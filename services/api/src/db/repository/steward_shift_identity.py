"""Queries for the steward identity table."""

from datetime import datetime
from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.models import StewardShiftIdentity


async def find_steward_ref(
    session: AsyncSession, android_id: UUID, shift_start: datetime
) -> UUID | None:
    """Return the steward's reference for this shift, or None if there is none.

    Unlike ``get_or_create_steward_ref`` this never writes. None means the
    steward sent nothing that shift, or the identity has been anonymized.
    """
    result = await session.exec(
        select(StewardShiftIdentity.steward_ref).where(
            StewardShiftIdentity.android_id == android_id,
            StewardShiftIdentity.shift_start == shift_start,
        )
    )
    return result.first()


async def get_or_create_steward_ref(
    session: AsyncSession, android_id: UUID, shift_start: datetime
) -> UUID:
    """Return the steward's reference for this shift, creating one if missing.

    The same steward gets the same reference for every call within one shift
    and a new random reference for each new shift. Creating a reference
    inserts and commits a new row. When two requests race to create the same
    identity, the loser's insert violates the unique constraint on
    (android_id, shift_start); that is caught and the winner's row is
    returned instead.
    """
    result = await session.exec(
        select(StewardShiftIdentity).where(
            StewardShiftIdentity.android_id == android_id,
            StewardShiftIdentity.shift_start == shift_start,
        )
    )
    identity = result.first()
    if identity is None:
        identity = StewardShiftIdentity(android_id=android_id, shift_start=shift_start)
        session.add(identity)
        try:
            await session.commit()
        except IntegrityError:
            await session.rollback()
            identity = (
                await session.exec(
                    select(StewardShiftIdentity).where(
                        StewardShiftIdentity.android_id == android_id,
                        StewardShiftIdentity.shift_start == shift_start,
                    )
                )
            ).first()
            if identity is None:
                raise
        else:
            await session.refresh(identity)
    return identity.steward_ref
