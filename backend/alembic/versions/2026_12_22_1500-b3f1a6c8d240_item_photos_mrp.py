"""catalog item photos and MRP

Revision ID: b3f1a6c8d240
Revises: 9e4b2c7d1f60
Create Date: 2026-12-22 15:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'b3f1a6c8d240'
down_revision: Union[str, Sequence[str], None] = '9e4b2c7d1f60'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("catalog_items", sa.Column("mrp", sa.Numeric(10, 2), nullable=True))
    op.add_column(
        "catalog_items",
        sa.Column("image_urls", postgresql.JSONB(astext_type=sa.Text()), server_default="[]", nullable=False),
    )
    op.execute("UPDATE catalog_items SET image_urls = jsonb_build_array(image_url) WHERE image_url IS NOT NULL")
    op.create_check_constraint(
        "mrp_above_price", "catalog_items", "mrp IS NULL OR (price IS NOT NULL AND mrp > price)"
    )


def downgrade() -> None:
    op.drop_constraint("mrp_above_price", "catalog_items", type_="check")
    op.drop_column("catalog_items", "image_urls")
    op.drop_column("catalog_items", "mrp")
