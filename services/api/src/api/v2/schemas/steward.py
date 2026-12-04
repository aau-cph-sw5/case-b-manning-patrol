"""Response bodies for the stewards endpoint."""

from uuid import UUID

from pydantic import BaseModel


class Steward(BaseModel):
    """A registered steward phone (Android device)."""

    android_id: UUID
    label: str


class StewardList(BaseModel):
    """Every registered steward device, so clients can pick an ``android_id``."""

    stewards: list[Steward]
