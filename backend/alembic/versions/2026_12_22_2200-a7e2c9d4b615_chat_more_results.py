"""the search behind a chat answer, for its "See all" button

Revision ID: a7e2c9d4b615
Revises: d5f1b3c8a629
Create Date: 2026-12-22 22:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'a7e2c9d4b615'
down_revision: Union[str, Sequence[str], None] = 'd5f1b3c8a629'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("chat_messages", sa.Column("more", postgresql.JSONB(none_as_null=True), nullable=True))


def downgrade() -> None:
    op.drop_column("chat_messages", "more")
