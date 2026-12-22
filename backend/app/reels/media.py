"""Reel video files on our own server (spec 006): upload, check, compress, cover picture, delete.

ffmpeg comes bundled with the imageio-ffmpeg package, so nothing extra is installed on the machine
and nothing is sent to an outside media service.
"""

import logging
import re
import shutil
import subprocess
import uuid
from dataclasses import dataclass
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

log = logging.getLogger(__name__)

MAX_UPLOAD_BYTES = 50 * 1024 * 1024
MAX_SECONDS = 90
CHUNK = 1024 * 1024
FFMPEG_TIMEOUT = 300  # seconds


class VideoError(Exception):
    """A video we cannot use; the message is shown to the merchant."""


def reels_dir() -> Path:
    path = get_settings().media_root() / "reels"
    path.mkdir(parents=True, exist_ok=True)
    return path


def tmp_dir() -> Path:
    path = get_settings().media_root() / "tmp"
    path.mkdir(parents=True, exist_ok=True)
    return path


def ffmpeg_exe() -> str:
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


def media_path(name: str | None) -> Path | None:
    """The stored file for a reel, or None when missing. Names are ours (uuid-based), never user input."""
    if not name or "/" in name or "\\" in name or ".." in name:
        return None
    path = reels_dir() / name
    return path if path.is_file() else None


def _looks_like_video(head: bytes) -> bool:
    # MP4 / MOV / 3GP: an ISO-BMFF "ftyp" box right at the start; WebM / MKV: the EBML header.
    return (len(head) >= 12 and head[4:8] == b"ftyp") or head.startswith(b"\x1a\x45\xdf\xa3")


async def save_upload(upload: UploadFile) -> Path:
    """Stream the upload to a temp file, refusing it past 50 MB or when it isn't a video."""
    path = tmp_dir() / f"upload-{uuid.uuid4().hex}"
    size = 0
    try:
        with path.open("wb") as out:
            first = True
            while chunk := await upload.read(CHUNK):
                if first:
                    if not _looks_like_video(chunk[:16]):
                        raise HTTPException(
                            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                            "This file is not a supported video. Use MP4, MOV or WebM.",
                        )
                    first = False
                size += len(chunk)
                if size > MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        status.HTTP_413_CONTENT_TOO_LARGE, "The video is larger than 50 MB. Please pick a shorter or smaller video."
                    )
                out.write(chunk)
        if size == 0:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "The video file is empty.")
    except BaseException:
        path.unlink(missing_ok=True)
        raise
    return path


@dataclass
class Probe:
    duration: float
    has_audio: bool


_DURATION = re.compile(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)")


def probe(path: Path) -> Probe:
    """Read length and streams with `ffmpeg -i` (the bundled build has no ffprobe)."""
    result = subprocess.run(
        [ffmpeg_exe(), "-hide_banner", "-i", str(path)],
        capture_output=True, text=True, errors="replace", timeout=60,
    )
    info = result.stderr
    match = _DURATION.search(info)
    if " Video:" not in info or match is None:
        raise VideoError("This file is not a supported video. Use MP4, MOV or WebM.")
    h, m, s = match.groups()
    duration = int(h) * 3600 + int(m) * 60 + float(s)
    return Probe(duration=duration, has_audio=" Audio:" in info)


def check_upload(path: Path, max_seconds: int = MAX_SECONDS, what: str = "Reels") -> Probe:
    """Raise a 415 / 422 for anything that isn't a usable video of at most `max_seconds`."""
    try:
        info = probe(path)
    except VideoError as e:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, str(e)) from None
    if info.duration > max_seconds + 0.5:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"The video is {round(info.duration)} seconds long. {what} can be at most {max_seconds} seconds.",
        )
    if info.duration < 1:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "The video is shorter than 1 second.")
    return info


def _run(args: list[str]) -> None:
    result = subprocess.run(
        [ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y", *args],
        capture_output=True, text=True, errors="replace", timeout=FFMPEG_TIMEOUT,
    )
    if result.returncode != 0:
        log.warning("ffmpeg failed: %s", result.stderr[-1000:])
        raise VideoError("The video could not be processed. Try another file.")


# Fit inside 720×1280 (portrait reel size) keeping the shape, even sizes for H.264.
SCALE = "scale='min(720,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2"


def make_thumbnail(video: Path, target: Path, duration: float) -> None:
    at = "1" if duration >= 2 else "0"
    _run(["-ss", at, "-i", str(video), "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "4", str(target)])


def compress(source: Path, base_name: str, folder: Path | None = None) -> tuple[str, str, float]:
    """Make the phone-friendly MP4 and its JPEG cover in `folder` (MEDIA_DIR/reels by default). Returns (video, cover, seconds)."""
    info = probe(source)
    folder = folder or reels_dir()
    video_name, cover_name = f"{base_name}.mp4", f"{base_name}.jpg"
    video, cover = folder / video_name, folder / cover_name
    partial = folder / f"{base_name}.part.mp4"
    try:
        audio = ["-c:a", "aac", "-b:a", "96k", "-ac", "2"] if info.has_audio else ["-an"]
        _run([
            "-i", str(source), "-t", str(MAX_SECONDS),
            "-vf", SCALE, "-c:v", "libx264", "-preset", "veryfast", "-crf", "28",
            "-pix_fmt", "yuv420p", "-r", "30", *audio, "-movflags", "+faststart", str(partial),
        ])
        partial.replace(video)
        make_thumbnail(video, cover, info.duration)
    except BaseException:
        for leftover in (partial, video, cover):
            leftover.unlink(missing_ok=True)
        raise
    return video_name, cover_name, round(min(info.duration, MAX_SECONDS), 1)


def delete_files(*names: str | None) -> None:
    folder = reels_dir()
    for name in names:
        if name and "/" not in name and "\\" not in name and ".." not in name:
            (folder / name).unlink(missing_ok=True)


def clean_tmp() -> None:
    shutil.rmtree(get_settings().media_root() / "tmp", ignore_errors=True)
