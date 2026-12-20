"""Background processing of an uploaded reel: compress, make the cover, then mark it live or failed."""

import logging
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import update

from app.db import SessionLocal
from app.models import Reel
from app.reels import media

log = logging.getLogger(__name__)

STUCK_AFTER = timedelta(minutes=10)


def process_reel(reel_id: int, upload: Path) -> None:
    """Runs after the upload response is sent (FastAPI BackgroundTasks, in a worker thread)."""
    try:
        try:
            video, cover, seconds = media.compress(upload, f"reel-{reel_id}-{uuid.uuid4().hex[:12]}")
        except media.VideoError as e:
            _finish(reel_id, status="failed", error=str(e))
            return
        except Exception:
            log.exception("Processing reel %s failed", reel_id)
            _finish(reel_id, status="failed", error="The video could not be processed. Try another file.")
            return

        if not _finish(reel_id, status="live", video_file=video, thumbnail_file=cover, duration_seconds=seconds):
            media.delete_files(video, cover)  # the reel was deleted while it was processing
    finally:
        upload.unlink(missing_ok=True)


def _finish(reel_id: int, **values) -> bool:
    with SessionLocal() as db:
        reel = db.get(Reel, reel_id)
        if reel is None:
            return False
        for key, value in values.items():
            setattr(reel, key, value)
        if values.get("status") == "live":
            reel.error = None
        db.commit()
        return True


def fail_stuck_reels() -> None:
    """On start-up: reels left processing by a crash or restart can never finish, so mark them failed."""
    cutoff = datetime.now(UTC) - STUCK_AFTER
    with SessionLocal() as db:
        db.execute(
            update(Reel)
            .where(Reel.status == "processing", Reel.created_at < cutoff)
            .values(status="failed", error="Processing stopped. Please delete this reel and upload it again.")
        )
        db.commit()
