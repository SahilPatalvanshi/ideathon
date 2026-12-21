"""catalog item tags

Spec 008: multilingual search tags on catalog items, a lower-case search_text column and a
pg_trgm GIN index for typo-tolerant search. Existing items get search_text from name + description.

Revision ID: 81f836713d81
Revises: cabb26369e2a
Create Date: 2026-12-20 21:57:55.964836

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '81f836713d81'
down_revision: Union[str, Sequence[str], None] = 'cabb26369e2a'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    op.add_column('catalog_items', sa.Column('tags', postgresql.JSONB(astext_type=sa.Text()), server_default='{}', nullable=False))
    op.add_column('catalog_items', sa.Column('search_text', sa.Text(), server_default='', nullable=False))
    op.create_index('ix_catalog_items_search_trgm', 'catalog_items', ['search_text'], unique=False, postgresql_using='gin', postgresql_ops={'search_text': 'gin_trgm_ops'})
    op.execute(
        "UPDATE catalog_items SET search_text = "
        "lower(trim(regexp_replace(name || ' ' || coalesce(description, ''), '\\s+', ' ', 'g')))"
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_catalog_items_search_trgm', table_name='catalog_items', postgresql_using='gin', postgresql_ops={'search_text': 'gin_trgm_ops'})
    op.drop_column('catalog_items', 'search_text')
    op.drop_column('catalog_items', 'tags')
