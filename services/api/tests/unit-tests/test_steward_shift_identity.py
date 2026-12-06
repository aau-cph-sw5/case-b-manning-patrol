"""Tests for the steward identity repository."""

from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from uuid import uuid4

import pytest
import pytest_asyncio
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel, func, select
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.models import StewardShiftIdentity
from src.db.repository.steward_shift_identity import (
    find_steward_ref,
    get_or_create_steward_ref,
)

ANNA = uuid4()
BO = uuid4()
NIGHT_1 = datetime(2026, 11, 11, 0, 0, tzinfo=UTC)
NIGHT_2 = datetime(2026, 11, 12, 0, 0, tzinfo=UTC)


@pytest_asyncio.fixture
async def session() -> AsyncGenerator[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)

    async with AsyncSession(engine) as session:
        yield session

    await engine.dispose()


@pytest.mark.asyncio
async def test_same_steward_same_shift_gets_same_ref(session):
    first = await get_or_create_steward_ref(session, ANNA, NIGHT_1)
    second = await get_or_create_steward_ref(session, ANNA, NIGHT_1)

    assert first == second


@pytest.mark.asyncio
async def test_same_steward_new_shift_gets_new_ref(session):
    first_night = await get_or_create_steward_ref(session, ANNA, NIGHT_1)
    second_night = await get_or_create_steward_ref(session, ANNA, NIGHT_2)

    assert first_night != second_night


@pytest.mark.asyncio
async def test_different_stewards_same_shift_get_different_refs(session):
    anna = await get_or_create_steward_ref(session, ANNA, NIGHT_1)
    bo = await get_or_create_steward_ref(session, BO, NIGHT_1)

    assert anna != bo


@pytest.mark.asyncio
async def test_same_shift_creates_only_one_row(session):
    await get_or_create_steward_ref(session, ANNA, NIGHT_1)
    await get_or_create_steward_ref(session, ANNA, NIGHT_1)

    rows = (await session.exec(select(StewardShiftIdentity))).all()
    assert len(rows) == 1


@pytest.mark.asyncio
async def test_new_row_stores_android_id_and_is_not_anonymized(session):
    ref = await get_or_create_steward_ref(session, ANNA, NIGHT_1)

    row = await session.get(StewardShiftIdentity, ref)
    assert row is not None
    assert row.android_id == ANNA
    assert row.shift_start == NIGHT_1
    assert row.anonymized_at is None


@pytest.mark.asyncio
async def test_find_returns_the_ref_of_that_shift(session):
    ref = await get_or_create_steward_ref(session, ANNA, NIGHT_1)
    await get_or_create_steward_ref(session, ANNA, NIGHT_2)

    assert await find_steward_ref(session, ANNA, NIGHT_1) == ref


@pytest.mark.asyncio
async def test_find_returns_none_for_a_shift_without_identity(session):
    await get_or_create_steward_ref(session, ANNA, NIGHT_1)

    assert await find_steward_ref(session, ANNA, NIGHT_2) is None
    assert await find_steward_ref(session, BO, NIGHT_1) is None


@pytest.mark.asyncio
async def test_find_does_not_create_an_identity(session):
    await find_steward_ref(session, ANNA, NIGHT_1)

    count = await session.exec(select(func.count()).select_from(StewardShiftIdentity))
    assert count.one() == 0


@pytest.mark.asyncio
async def test_lost_insert_race_returns_the_existing_ref(session, monkeypatch):
    existing = await get_or_create_steward_ref(session, ANNA, NIGHT_1)

    real_exec = session.exec
    real_commit = session.commit
    state = {"select_done": False, "commit_done": False}

    async def fake_exec(*args, **kwargs):
        if not state["select_done"]:
            state["select_done"] = True

            class EmptyResult:
                def first(self):
                    return None

            return EmptyResult()
        return await real_exec(*args, **kwargs)

    async def fake_commit():
        if not state["commit_done"]:
            state["commit_done"] = True
            raise IntegrityError("INSERT", {}, Exception("duplicate key"))
        return await real_commit()

    monkeypatch.setattr(session, "exec", fake_exec)
    monkeypatch.setattr(session, "commit", fake_commit)

    assert await get_or_create_steward_ref(session, ANNA, NIGHT_1) == existing
