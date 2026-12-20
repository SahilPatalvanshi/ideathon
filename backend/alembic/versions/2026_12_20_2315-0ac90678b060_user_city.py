"""user city

Revision ID: 0ac90678b060
Revises: 81f836713d81
Create Date: 2026-12-20 23:15:57.055196

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0ac90678b060'
down_revision: Union[str, Sequence[str], None] = '81f836713d81'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("city", sa.String(length=60), nullable=True))
    op.create_index(op.f("ix_users_city"), "users", ["city"])
    op.execute("UPDATE users SET city = 'Ahmedabad' WHERE city IS NULL")


def downgrade() -> None:
    op.drop_index(op.f("ix_users_city"), table_name="users")
    op.drop_column("users", "city")
