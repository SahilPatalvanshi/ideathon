"""Product and service videos uploaded by merchants, stored on our own server next to the photos.

The upload is checked and compressed exactly like a reel (app/reels/media.py): a phone-friendly MP4
plus a JPEG poster with the same name. Served at /api/catalog-videos/<name>.mp4 and <name>.jpg; the
.mp4 URL is what the item's video_urls keeps.
"""

import re
import subprocess
import uuid
from pathlib import Path

from fastapi import UploadFile
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.catalog.photos import photos_dir
from app.models import CatalogItem
from app.reels import media

MAX_SECONDS = 60
URL_PREFIX = "/api/catalog-videos/"
_NAME = re.compile(r"[0-9a-f]{32}\.(?:mp4|jpg)")


def videos_dir() -> Path:
    path = photos_dir() / "videos"
    path.mkdir(parents=True, exist_ok=True)
    return path


def video_path(name: str) -> Path | None:
    """The stored video or poster, or None. Only our own uuid-based names are accepted."""
    if not _NAME.fullmatch(name):
        return None
    path = videos_dir() / name
    return path if path.is_file() else None


def _process(source: Path) -> str:
    media.check_upload(source, max_seconds=MAX_SECONDS, what="Product videos")
    try:
        name, _, _ = media.compress(source, uuid.uuid4().hex, folder=videos_dir())
    except subprocess.TimeoutExpired as exc:
        raise media.VideoError("That video took too long to process. Try a shorter one.") from exc
    return URL_PREFIX + name


async def save_video(upload: UploadFile) -> str:
    """Store a new video and return its URL. Raises HTTPException or VideoError with a friendly message."""
    source = await media.save_upload(upload)
    try:
        return await run_in_threadpool(_process, source)  # ffmpeg takes seconds; keep the server free
    finally:
        source.unlink(missing_ok=True)


def delete_unused(db: Session, old: list[str] | None, new: list[str] | None = None) -> None:
    """Remove files that were in `old`, are not in `new`, and no other item uses. Call after commit."""
    for url in set(old or []) - set(new or []):
        if db.scalar(select(CatalogItem.id).where(CatalogItem.video_urls.contains([url])).limit(1)) is not None:
            continue
        path = video_path(url.removeprefix(URL_PREFIX))
        if path is not None:
            path.unlink(missing_ok=True)
            path.with_suffix(".jpg").unlink(missing_ok=True)
