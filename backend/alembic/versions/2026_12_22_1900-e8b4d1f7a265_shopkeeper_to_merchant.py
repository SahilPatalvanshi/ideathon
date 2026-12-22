"""rename the shopkeeper role to merchant

Renames the role value, the demo logins (shopkeeper1@example.com becomes merchant1@example.com)
and the demo reel files. No rows are added or removed.

Revision ID: e8b4d1f7a265
Revises: d5a7c3e9f102
Create Date: 2026-12-22 19:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.core.config import get_settings


# revision identifiers, used by Alembic.
revision: str = 'e8b4d1f7a265'
down_revision: Union[str, Sequence[str], None] = 'd5a7c3e9f102'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _rename(old: str, new: str) -> None:
    op.execute(f"ALTER TYPE user_role RENAME VALUE '{old}' TO '{new}'")
    conn = op.get_bind()
    # Only the demo accounts made by scripts/seed.py; real people's emails stay as they are.
    conn.execute(
        sa.text("UPDATE users SET email = :new || substr(email, length(:old) + 1) WHERE email ~ :pattern"),
        {"old": old, "new": new, "pattern": rf"^{old}[0-9]+@example\.com$"},
    )
    for column in ("video_file", "thumbnail_file"):
        conn.execute(
            sa.text(f"UPDATE reels SET {column} = replace({column}, :old, :new) WHERE {column} LIKE :old || '%'"),
            {"old": f"demo-{old}", "new": f"demo-{new}"},
        )
    # Demo videos on this computer. Any that are missing are made again by scripts/seed.py.
    for path in (get_settings().media_root() / "reels").glob(f"demo-{old}*"):
        target = path.with_name(path.name.replace(old, new, 1))
        if not target.exists():
            path.rename(target)


def upgrade() -> None:
    _rename("shopkeeper", "merchant")


def downgrade() -> None:
    _rename("merchant", "shopkeeper")
