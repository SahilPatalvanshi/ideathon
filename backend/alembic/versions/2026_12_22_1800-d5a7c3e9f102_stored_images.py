"""shop and offer photos stored in Postgres

Revision ID: d5a7c3e9f102
Revises: b3f1a6c8d240
Create Date: 2026-12-22 18:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd5a7c3e9f102'
down_revision: Union[str, Sequence[str], None] = 'b3f1a6c8d240'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "images",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("owner_id", sa.Integer(), nullable=True),
        sa.Column("kind", sa.Enum("shop_logo", "shop_cover", "offer", name="image_kind"), nullable=False),
        sa.Column("content_type", sa.String(length=40), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_images_owner_id"), "images", ["owner_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_images_owner_id"), table_name="images")
    op.drop_table("images")
    sa.Enum(name="image_kind").drop(op.get_bind(), checkfirst=True)
