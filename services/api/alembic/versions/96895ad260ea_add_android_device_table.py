"""add android device table

Revision ID: 96895ad260ea
Revises: 6594c8483332
Create Date: 2026-11-29 17:05:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
import sqlmodel.sql.sqltypes
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "96895ad260ea"
down_revision: str | Sequence[str] | None = "6594c8483332"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "android_device",
        sa.Column("android_id", sa.Uuid(), nullable=False),
        sa.Column("label", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.PrimaryKeyConstraint("android_id"),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table("android_device")
