"""Stream dashboard coverage and threshold updates to SSE clients."""

import asyncio
from collections.abc import AsyncGenerator
from datetime import UTC, datetime

from fastapi.sse import ServerSentEvent

from src.api.v2.schemas.config import AtRiskThreshold
from src.domain.coverage import StationCoverageReport
from src.services.config.at_risk_threshold_broadcaster import (
    AtRiskThresholdBroadcaster,
)
from src.services.station_coverage.coverage_updater import CoverageUpdater
from src.services.station_coverage.dashboard_presenter import DashboardPresenter
from src.services.station_coverage.sse_broadcaster import SseCoverageBroadcaster


class SSEDashboardStream:
    """Send dashboard and at-risk threshold events to one connected client."""

    def __init__(
        self,
        broadcaster: SseCoverageBroadcaster,
        threshold_broadcaster: AtRiskThresholdBroadcaster,
        presenter: DashboardPresenter,
        updater: CoverageUpdater,
    ) -> None:
        self.broadcaster = broadcaster
        self.threshold_broadcaster = threshold_broadcaster
        self.presenter = presenter
        self.updater = updater

    async def run_stream(self) -> AsyncGenerator[ServerSentEvent]:
        """Send initial values, then stream coverage and threshold updates.

        Updates that accumulate while the client is busy are coalesced into
        one event per queue. Both subscriptions are cleaned up when the
        generator is closed.
        """
        coverage_queue = self.broadcaster.subscribe()
        threshold_queue = self.threshold_broadcaster.subscribe()

        try:
            yield self._dashboard_event(self.updater.snapshot())
            yield self._threshold_event(self.threshold_broadcaster.current())

            while True:
                ready = await self._wait_for_refresh(
                    coverage_queue,
                    threshold_queue,
                )

                if coverage_queue in ready:
                    yield self._dashboard_event(self.updater.snapshot())

                if threshold_queue in ready:
                    yield self._threshold_event(self.threshold_broadcaster.current())
        finally:
            self.broadcaster.unsubscribe(coverage_queue)
            self.threshold_broadcaster.unsubscribe(threshold_queue)

    async def _wait_for_refresh(
        self,
        coverage_queue: asyncio.Queue,
        threshold_queue: asyncio.Queue,
    ) -> set[asyncio.Queue]:
        """Wait for either queue and drain pending updates from both."""
        ready = await self._wait_for_queue_updates(
            coverage_queue,
            threshold_queue,
        )
        self._drain_pending_updates(ready, (coverage_queue, threshold_queue))
        return ready

    async def _wait_for_queue_updates(
        self,
        coverage_queue: asyncio.Queue,
        threshold_queue: asyncio.Queue,
    ) -> set[asyncio.Queue]:
        """Wait for one update and collect queue reads completed during cleanup."""
        tasks = {
            asyncio.create_task(queue.get()): queue
            for queue in (coverage_queue, threshold_queue)
        }

        try:
            done, _pending = await asyncio.wait(
                tasks,
                return_when=asyncio.FIRST_COMPLETED,
            )
        finally:
            for task in tasks:
                if not task.done():
                    task.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)

        ready = {
            queue
            for task, queue in tasks.items()
            if task in done or (task.done() and not task.cancelled())
        }
        return ready

    @staticmethod
    def _drain_pending_updates(
        ready: set[asyncio.Queue],
        queues: tuple[asyncio.Queue, asyncio.Queue],
    ) -> None:
        """Discard queued events and mark their queues as ready."""
        for queue in queues:
            while not queue.empty():
                queue.get_nowait()
                ready.add(queue)

    def _dashboard_event(
        self,
        station_reports: list[StationCoverageReport],
    ) -> ServerSentEvent:
        dashboard = self.presenter.to_dashboard(
            station_reports,
            sent_at=datetime.now(UTC),
        )
        return ServerSentEvent(data=dashboard, event="dashboard")

    def _threshold_event(self, minutes: int) -> ServerSentEvent:
        threshold = AtRiskThreshold(at_risk_threshold_minutes=minutes)
        return ServerSentEvent(data=threshold, event="at-risk-threshold")
