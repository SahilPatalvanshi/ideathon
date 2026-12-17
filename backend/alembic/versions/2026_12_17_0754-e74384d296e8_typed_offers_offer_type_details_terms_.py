"""typed offers: offer_type, details, terms, badge_text

Revision ID: e74384d296e8
Revises: 33b77737ddce
Create Date: 2026-12-17 07:54:35.246206

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'e74384d296e8'
down_revision: Union[str, Sequence[str], None] = '33b77737ddce'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


OFFER_TYPES = (
    "percentage", "flat", "buy_x_get_y", "combo", "special_price", "free_gift", "free_delivery", "up_to",
    "festival", "quantity", "group", "food_experience", "voucher", "social", "lucky_draw", "custom",
)
offer_type = postgresql.ENUM(*OFFER_TYPES, name="offer_type", create_type=False)


def upgrade() -> None:
    """Typed offers: move discount_percent into details.percent with type 'percentage'."""
    offer_type.create(op.get_bind(), checkfirst=True)
    op.add_column("offers", sa.Column("offer_type", offer_type, nullable=False, server_default="percentage"))
    op.add_column(
        "offers",
        sa.Column("details", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default="{}"),
    )
    op.add_column("offers", sa.Column("terms", sa.Text(), nullable=True))
    op.add_column("offers", sa.Column("badge_text", sa.String(length=24), nullable=True))
    op.execute("UPDATE offers SET details = jsonb_build_object('percent', discount_percent)")
    op.alter_column("offers", "offer_type", server_default=None)
    op.create_index(op.f("ix_offers_offer_type"), "offers", ["offer_type"], unique=False)
    # Dropping the column also drops its CHECK constraint (discount_range).
    op.drop_column("offers", "discount_percent")


def downgrade() -> None:
    """Offers of other types can't be expressed as a percent, so they are deleted."""
    op.add_column("offers", sa.Column("discount_percent", sa.Integer(), nullable=True))
    op.execute("DELETE FROM offers WHERE offer_type <> 'percentage'")
    op.execute("UPDATE offers SET discount_percent = (details->>'percent')::int")
    op.alter_column("offers", "discount_percent", nullable=False)
    op.create_check_constraint("discount_range", "offers", "discount_percent BETWEEN 1 AND 100")
    op.drop_index(op.f("ix_offers_offer_type"), table_name="offers")
    op.drop_column("offers", "badge_text")
    op.drop_column("offers", "terms")
    op.drop_column("offers", "details")
    op.drop_column("offers", "offer_type")
    offer_type.drop(op.get_bind(), checkfirst=True)
