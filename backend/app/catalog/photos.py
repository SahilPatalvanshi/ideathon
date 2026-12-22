"""Product and service photos uploaded by shopkeepers, stored on our own server.

Like profile photos (app/users/photos.py) the upload is checked by its first bytes (JPEG, PNG or
WebP) and re-encoded by ffmpeg to a fresh JPEG with all metadata (camera, GPS) dropped. Product
photos keep their shape: they are only scaled down to fit in 1600 × 1600.

A stored photo is served at /api/catalog-photos/<name>, the URL saved in the item's image_urls.
"""

import logging
import re
import subprocess
import uuid
from pathlib import Path

from fastapi import UploadFile

from app.core.config import get_settings
from app.reels.media import ffmpeg_exe
from app.users.photos import PhotoError, _is_image

log = logging.getLogger(__name__)

MAX_PHOTO_BYTES = 8 * 1024 * 1024
MAX_SIDE = 1600
MAX_PHOTOS = 8
URL_PREFIX = "/api/catalog-photos/"
_NAME = re.compile(r"[0-9a-f]{32}\.jpg")
OWN_URL = re.compile(re.escape(URL_PREFIX) + _NAME.pattern)

__all__ = ["MAX_PHOTOS", "OWN_URL", "PhotoError", "delete_unused", "photo_path", "save_photo"]


def photos_dir() -> Path:
    path = get_settings().media_root() / "catalog"
    path.mkdir(parents=True, exist_ok=True)
    return path


def photo_path(name: str) -> Path | None:
    """The stored photo, or None. Only our own uuid-based names are accepted."""
    if not _NAME.fullmatch(name):
        return None
    path = photos_dir() / name
    return path if path.is_file() else None


async def save_photo(upload: UploadFile) -> str:
    """Store a new photo and return its URL. Raises PhotoError with a friendly message."""
    data = await upload.read(MAX_PHOTO_BYTES + 1)
    if len(data) > MAX_PHOTO_BYTES:
        raise PhotoError("That photo is over 8 MB. Pick a smaller one.")
    if not _is_image(data[:16]):
        raise PhotoError("That file isn't a JPEG, PNG or WebP photo.")

    stem = uuid.uuid4().hex
    source = photos_dir() / f"{stem}.upload"
    target = photos_dir() / f"{stem}.jpg"
    source.write_bytes(data)
    scale = (
        f"scale=w='min({MAX_SIDE},iw)':h='min({MAX_SIDE},ih)':force_original_aspect_ratio=decrease,"
        "scale=trunc(iw/2)*2:trunc(ih/2)*2"
    )
    try:
        result = subprocess.run(
            [
                ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
                "-vf", scale, "-frames:v", "1", "-map_metadata", "-1", "-q:v", "3", str(target),
            ],
            capture_output=True, text=True, timeout=60, check=False,
        )
        if result.returncode != 0 or not target.is_file():
            log.warning("Catalog photo re-encode failed: %s", result.stderr[-500:])
            target.unlink(missing_ok=True)
            raise PhotoError("We couldn't read that photo. Try another one.")
    except subprocess.TimeoutExpired as exc:
        target.unlink(missing_ok=True)
        raise PhotoError("That photo took too long to process. Try a smaller one.") from exc
    finally:
        source.unlink(missing_ok=True)
    return URL_PREFIX + target.name


def delete_unused(old: list[str] | None, new: list[str] | None = None) -> None:
    """Remove our stored files that were in `old` but are no longer in `new`."""
    keep = set(new or [])
    for url in old or []:
        if url not in keep and OWN_URL.fullmatch(url):
            path = photo_path(url.removeprefix(URL_PREFIX))
            if path is not None:
                path.unlink(missing_ok=True)
