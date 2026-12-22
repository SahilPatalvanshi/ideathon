"""shop star ratings and reviews

Revision ID: d5f1b3c8a629
Revises: c4e9a2b7f518
Create Date: 2026-12-22 21:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd5f1b3c8a629'
down_revision: Union[str, Sequence[str], None] = 'c4e9a2b7f518'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "shop_reviews",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("shop_id", sa.Integer(), sa.ForeignKey("shops.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("stars", sa.SmallInteger(), nullable=False),
        sa.Column("body", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("stars BETWEEN 1 AND 5", name="stars_1_to_5"),
        sa.UniqueConstraint("shop_id", "user_id", name="uq_shop_review_user"),
    )
    op.create_index("ix_shop_reviews_shop_id", "shop_reviews", ["shop_id"])
    op.create_index("ix_shop_reviews_user_id", "shop_reviews", ["user_id"])


def downgrade() -> None:
    op.drop_table("shop_reviews")
