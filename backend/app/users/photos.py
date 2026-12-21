"""Profile photos (spec 010 FR-002): stored on our own server, re-encoded so no metadata survives.

The upload is checked by its first bytes (JPEG, PNG or WebP), then ffmpeg crops it to a centred
square, scales it to 512 px and writes a fresh JPEG with all metadata (camera, GPS) dropped.
"""

import logging
import subprocess
import uuid
from pathlib import Path

from fastapi import UploadFile

from app.core.config import get_settings
from app.reels.media import ffmpeg_exe

log = logging.getLogger(__name__)

MAX_PHOTO_BYTES = 3 * 1024 * 1024
SIZE = 512


class PhotoError(Exception):
    """A photo we cannot use; the message is shown to the user."""


def photos_dir() -> Path:
    path = get_settings().media_root() / "avatars"
    path.mkdir(parents=True, exist_ok=True)
    return path


def photo_path(name: str | None) -> Path | None:
    """The stored photo, or None. Names are ours (uuid-based), never user input."""
    if not name or "/" in name or "\\" in name or ".." in name:
        return None
    path = photos_dir() / name
    return path if path.is_file() else None


def _is_image(head: bytes) -> bool:
    return (
        head.startswith(b"\xff\xd8\xff")  # JPEG
        or head.startswith(b"\x89PNG\r\n\x1a\n")  # PNG
        or (head[:4] == b"RIFF" and head[8:12] == b"WEBP")  # WebP
    )


async def save_photo(upload: UploadFile) -> str:
    """Store a new photo and return its file name. Raises PhotoError with a friendly message."""
    data = await upload.read(MAX_PHOTO_BYTES + 1)
    if len(data) > MAX_PHOTO_BYTES:
        raise PhotoError("That photo is over 3 MB. Pick a smaller one.")
    if not _is_image(data[:16]):
        raise PhotoError("That file isn't a JPEG, PNG or WebP photo.")

    stem = uuid.uuid4().hex
    source = photos_dir() / f"{stem}.upload"
    target = photos_dir() / f"{stem}.jpg"
    source.write_bytes(data)
    try:
        result = subprocess.run(
            [
                ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
                "-vf", f"crop='min(iw,ih)':'min(iw,ih)',scale={SIZE}:{SIZE}",
                "-frames:v", "1", "-map_metadata", "-1", "-q:v", "4", str(target),
            ],
            capture_output=True, text=True, timeout=60, check=False,
        )
        if result.returncode != 0 or not target.is_file():
            log.warning("Photo re-encode failed: %s", result.stderr[-500:])
            target.unlink(missing_ok=True)
            raise PhotoError("We couldn't read that photo. Try another one.")
    except subprocess.TimeoutExpired as exc:
        target.unlink(missing_ok=True)
        raise PhotoError("That photo took too long to process. Try a smaller one.") from exc
    finally:
        source.unlink(missing_ok=True)
    return target.name


def delete_photo(name: str | None) -> None:
    path = photo_path(name)
    if path is not None:
        path.unlink(missing_ok=True)
