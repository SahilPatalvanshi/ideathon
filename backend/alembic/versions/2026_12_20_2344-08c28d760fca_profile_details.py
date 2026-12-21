"""profile details

Revision ID: 08c28d760fca
Revises: 0ac90678b060
Create Date: 2026-12-20 23:44:27.360580

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '08c28d760fca'
down_revision: Union[str, Sequence[str], None] = '0ac90678b060'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("gender", sa.String(length=20), nullable=True))
    op.add_column("users", sa.Column("date_of_birth", sa.Date(), nullable=True))
    op.add_column("users", sa.Column("interests", postgresql.JSONB(), server_default="[]", nullable=False))
    op.add_column("users", sa.Column("preferred_language", sa.String(length=5), nullable=True))
    op.add_column("users", sa.Column("bio", sa.String(length=160), nullable=True))
    op.add_column("users", sa.Column("photo_file", sa.String(length=120), nullable=True))


def downgrade() -> None:
    for column in ("photo_file", "bio", "preferred_language", "interests", "date_of_birth", "gender"):
        op.drop_column("users", column)
