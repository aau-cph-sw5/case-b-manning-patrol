"""Database table for registered Android devices."""

from uuid import UUID

from sqlmodel import Field, SQLModel


class AndroidDevice(SQLModel, table=True):
    """A registered steward phone, identified by its ``android_id``.

    Only devices in this table may send events: the event producer looks
    every incoming ``android_id`` up here and rejects unknown devices.
    Rows are seeded from ``src/data/androids.v1.json`` on every app start.
    """

    __tablename__ = "android_device"

    android_id: UUID = Field(primary_key=True)
    label: str
