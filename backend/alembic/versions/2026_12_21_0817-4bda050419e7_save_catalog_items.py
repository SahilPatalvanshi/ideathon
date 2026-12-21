"""save catalog items

Revision ID: 4bda050419e7
Revises: 08c28d760fca
Create Date: 2026-12-21 08:17:37.501302

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4bda050419e7'
down_revision: Union[str, Sequence[str], None] = '08c28d760fca'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("saves", sa.Column("item_id", sa.Integer(), nullable=True))
    op.create_foreign_key("saves_item_id_fkey", "saves", "catalog_items", ["item_id"], ["id"], ondelete="CASCADE")
    op.create_index("ix_saves_item_id", "saves", ["item_id"])
    op.create_unique_constraint("uq_save_item", "saves", ["user_id", "item_id"])
    op.drop_constraint("exactly_one_target", "saves", type_="check")
    op.create_check_constraint("exactly_one_target", "saves", "num_nonnulls(shop_id, reel_id, offer_id, item_id) = 1")


def downgrade() -> None:
    op.execute("DELETE FROM saves WHERE item_id IS NOT NULL")
    op.drop_constraint("exactly_one_target", "saves", type_="check")
    op.create_check_constraint("exactly_one_target", "saves", "num_nonnulls(shop_id, reel_id, offer_id) = 1")
    op.drop_constraint("uq_save_item", "saves", type_="unique")
    op.drop_index("ix_saves_item_id", table_name="saves")
    op.drop_constraint("saves_item_id_fkey", "saves", type_="foreignkey")
    op.drop_column("saves", "item_id")
