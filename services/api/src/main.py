"""
Manning Patrol Backend

Main FastAPI application.
"""

import asyncio
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from sqlmodel.ext.asyncio.session import AsyncSession

from src.api.limiter import limiter, rate_limit
from src.api.v2.routers import report_data
from src.db.repository.train import get_train_lines, get_trains
from src.services.anonymizer import anonymize_old_records
from src.services.compliance.reconstruction import ComplianceReconstructor
from src.services.config.at_risk_threshold_broadcaster import AtRiskThresholdBroadcaster
from src.services.config.config_service import ConfigService
from src.services.event_store.event_producer import (
    AndroidIdNotFoundError,
    EventValidationError,
    TargetEventNotFoundError,
)
from src.services.patrol_record.record_builder import RecordBuildError
from src.services.shared.interval_builder import IntervalBuilder
from src.services.shared.shift_schedule import ShiftSchedule
from src.services.station_coverage.at_risk_tracker import AtRiskTracker
from src.services.station_coverage.coverage_clock_tick import CoverageClockTick
from src.services.station_coverage.coverage_service import CoverageService
from src.services.station_coverage.coverage_updater import CoverageUpdater
from src.services.station_coverage.coverage_window import (
    MIN_QUALIFYING_DURATIONS,
    TIME_UNTIL_NEXT_NEEDED_PATROL,
    CoverageWindow,
)
from src.services.station_coverage.dashboard_presenter import DashboardPresenter
from src.services.station_coverage.overdue_tracker import OverdueTracker
from src.services.station_coverage.sse_broadcaster import SseCoverageBroadcaster
from src.services.train_manning.sse_broadcaster import SseTrainManningBroadcaster
from src.services.train_manning.train_manning_clock_tick import TrainManningClockTick
from src.services.train_manning.train_manning_evaluator import TrainManningEvaluator
from src.services.train_manning.train_manning_service import TrainManningService
from src.services.train_manning.train_manning_updater import (
    TrainManningDeps,
    TrainManningUpdater,
)
from src.services.train_manning.trains_update_presenter import TrainsUpdatePresenter

from .api.v2.routers import (
    adjustment,
    at_risk_tracker,
    config,
    connection,
    dashboard_stream,
    health,
    patrol_record,
    patrol_session,
    trains_stream,
)
from .db.ingest import load_reference_data
from .db.main import engine, init_db
from .db.repository.station import get_station_lines, get_stations

API_PREFIX_V2 = "/api/v2"


async def run_anonymizer() -> None:
    """Anonymize personal records past their retention period in a new session."""
    async with AsyncSession(engine) as session:
        await anonymize_old_records(session)


def start_anonymizer_scheduler() -> AsyncIOScheduler:
    """Start a scheduler that runs the anonymizer every night at 02:00.

    The caller must call ``shutdown()`` on the returned scheduler on exit.
    """
    scheduler = AsyncIOScheduler()
    scheduler.add_job(run_anonymizer, "cron", hour=2, minute=0)
    scheduler.start()
    return scheduler


async def initialize_presenters(
    session: AsyncSession,
) -> tuple[DashboardPresenter, TrainsUpdatePresenter]:
    """
    Added this function to wrap some parameters for ``lifespan``, as CodeScene
    does not allow methods with more than 69 lines. Purely workaround.
    """
    return (
        DashboardPresenter(
            await get_stations(session),
            await get_station_lines(session),
        ),
        TrainsUpdatePresenter(
            await get_trains(session),
            await get_train_lines(session),
        ),
    )


async def _shutdown(
    scheduler: AsyncIOScheduler,
    coverage_tick: asyncio.Task,
    train_manning_tick: asyncio.Task,
) -> None:
    """Stop the anonymizer scheduler and clock ticks, and dispose the engine."""
    scheduler.shutdown()
    coverage_tick.cancel()
    train_manning_tick.cancel()
    await engine.dispose()


<<<<<<< HEAD
async def _start_monitoring_services(
    app: FastAPI,
    dashboard_presenter: DashboardPresenter,
    trains_update_presenter: TrainsUpdatePresenter,
    at_risk_threshold_broadcaster: AtRiskThresholdBroadcaster,
) -> tuple[AsyncIOScheduler, asyncio.Task, asyncio.Task]:
    """Create, initialize, and expose the coverage and manning services."""
=======
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Set up the database and pipelines; stop them on exit.

    Creates missing tables, reloads stations, trains and registered Android
    devices from the data files, computes coverage and train manning once and
    starts a 5-second clock tick for each. The updaters, SSE broadcasters and
    presenters are put on ``app.state`` for the dashboard and trains stream
    routers.
    """
    await init_db()
    async with AsyncSession(engine) as session:
        await load_reference_data(session)
        dashboard_presenter, trains_update_presenter = await initialize_presenters(
            session
        )

        at_risk_threshold_broadcaster = AtRiskThresholdBroadcaster(
            current_minutes=await ConfigService(session).get_at_risk_threshold_minutes()
        )

>>>>>>> 6896cfeed7b359a4f118bccebb849ec7953125fd
    builder = IntervalBuilder()
    rule = CoverageWindow(
        time_until_next_needed_patrol=TIME_UNTIL_NEXT_NEEDED_PATROL,
        min_qualifying_durations=MIN_QUALIFYING_DURATIONS,
    )
    shift_schedule = ShiftSchedule.from_file()
    sse_broadcaster = SseCoverageBroadcaster()
    overdue_tracker = OverdueTracker()
    at_risk_tracker = AtRiskTracker()
    service = CoverageService(builder, rule)
    coverage_updater = CoverageUpdater(
        service=service,
        overdue_tracker=overdue_tracker,
        at_risk_tracker=at_risk_tracker,
        publisher=sse_broadcaster,
        session_factory=lambda: AsyncSession(engine),
        clock=lambda: datetime.now(UTC),
        shift_schedule=shift_schedule,
    )
    train_manning_service = TrainManningService(builder, TrainManningEvaluator())
    train_manning_broadcaster = SseTrainManningBroadcaster()
    train_manning_updater = TrainManningUpdater(
        service=train_manning_service,
        publisher=train_manning_broadcaster,
        deps=TrainManningDeps(
            session_factory=lambda: AsyncSession(engine),
            clock=lambda: datetime.now(UTC),
            shift_schedule=shift_schedule,
        ),
    )
    compliance_reconstructor = ComplianceReconstructor(
        coverage_service=service,
        manning_service=train_manning_service,
        shift_schedule=shift_schedule,
    )
    await coverage_updater.refresh()
    await train_manning_updater.refresh()
    coverage_tick = asyncio.create_task(
        CoverageClockTick(coverage_updater, timedelta(seconds=5)).run()
    )
    train_manning_tick = asyncio.create_task(
        TrainManningClockTick(train_manning_updater, timedelta(seconds=5)).run()
    )

    app.state.coverage_updater = coverage_updater
    app.state.sse_broadcaster = sse_broadcaster
    app.state.at_risk_threshold_broadcaster = at_risk_threshold_broadcaster
    app.state.train_manning_updater = train_manning_updater
    app.state.train_manning_broadcaster = train_manning_broadcaster
    app.state.dashboard_presenter = dashboard_presenter
    app.state.trains_update_presenter = trains_update_presenter
    app.state.shift_schedule = shift_schedule
    app.state.compliance_reconstructor = compliance_reconstructor
    scheduler = start_anonymizer_scheduler()
    return scheduler, coverage_tick, train_manning_tick


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Set up the database and pipelines; stop them on exit.

    Creates tables, reloads reference data, computes coverage and manning once,
    starts the clock ticks and puts everything on ``app.state`` for the routers.
    """
    await init_db()
    async with AsyncSession(engine) as session:
        await load_reference_data(session)
        dashboard_presenter, trains_update_presenter = await initialize_presenters(
            session
        )

        at_risk_threshold_broadcaster = AtRiskThresholdBroadcaster(
            current_minutes=await ConfigService(session).get_at_risk_threshold_minutes()
        )

    scheduler, coverage_tick, train_manning_tick = await _start_monitoring_services(
        app,
        dashboard_presenter,
        trains_update_presenter,
        at_risk_threshold_broadcaster,
    )
    yield
    await _shutdown(scheduler, coverage_tick, train_manning_tick)


app = FastAPI(
    title="Manning Patrol Backend",
    lifespan=lifespan,
    dependencies=[Depends(rate_limit)],
)

app.state.limiter = limiter

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RateLimitExceeded)
async def rate_limit_exception_handler(
    request: Request, error: RateLimitExceeded
) -> JSONResponse:
    """Answer 429 when a client exceeds the rate limit"""
    response = JSONResponse(
        status_code=429,
        content={"code": "429", "message": f"Rate limit exceeded: {error.detail}"},
    )
    return request.app.state.limiter._inject_headers(
        response, request.state.view_rate_limit
    )


@app.exception_handler(EventValidationError)
async def event_validation_exception_handler(
    _: Request,
    error: EventValidationError,
) -> JSONResponse:
    """Answer 400 with the error message for an invalid event or adjustment."""
    return JSONResponse(status_code=400, content={"code": "400", "message": str(error)})


@app.exception_handler(TargetEventNotFoundError)
async def target_event_not_found_exception_handler(
    _: Request,
    error: TargetEventNotFoundError,
) -> JSONResponse:
    """Answer 404 when an adjustment targets an unknown event."""
    return JSONResponse(
        status_code=404,
        content={"code": "404", "message": str(error)},
    )


@app.exception_handler(AndroidIdNotFoundError)
async def android_id_not_found_exception_handler(
    _: Request,
    error: AndroidIdNotFoundError,
) -> JSONResponse:
    """Answer 404 when the device that sent an event is not registered."""
    return JSONResponse(
        status_code=404,
        content={"code": "404", "message": str(error)},
    )


@app.exception_handler(RecordBuildError)
async def record_build_exception_handler(
    _: Request,
    error: RecordBuildError,
) -> JSONResponse:
    """Answer 500 when a steward's patrol records cannot be read."""
    return JSONResponse(
        status_code=500,
        content={"code": "500", "message": str(error)},
    )


@app.exception_handler(report_data.ReportNotAvailableError)
async def report_not_available_exception_handler(
    _: Request,
    error: report_data.ReportNotAvailableError,
) -> JSONResponse:
    """Answer 400 when the requested report is unavailable."""
    return JSONResponse(status_code=400, content={"code": "400", "message": str(error)})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, error: RequestValidationError):
    """Answer request validation errors with 400 instead of FastAPI's 422."""
    return JSONResponse(status_code=400, content={"code": "400", "message": str(error)})


app.include_router(adjustment.router, prefix=API_PREFIX_V2)
app.include_router(at_risk_tracker.router, prefix=API_PREFIX_V2)
app.include_router(config.router, prefix=API_PREFIX_V2)
app.include_router(dashboard_stream.router, prefix=API_PREFIX_V2)
app.include_router(health.router, prefix=API_PREFIX_V2)
app.include_router(patrol_record.router, prefix=API_PREFIX_V2)
app.include_router(patrol_session.router, prefix=API_PREFIX_V2)
app.include_router(connection.router, prefix=API_PREFIX_V2)
app.include_router(trains_stream.router, prefix=API_PREFIX_V2)
app.include_router(report_data.router, prefix=API_PREFIX_V2)


@app.get("/ping")
async def ping():
    """Return a minimal response showing the server is up."""
    return {"message": "up"}


@app.get("/")
def hello():
    """Stub endpoint for root path."""
    return {"message": "Hello"}


def dev():
    """Run development server with reload."""
    import uvicorn

    uvicorn.run("src.main:app", host="0.0.0.0", port=8000, reload=True)
