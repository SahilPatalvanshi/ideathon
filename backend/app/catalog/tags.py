"""Multilingual search tags for catalog items (spec 014).

Tags come from the fine-tuned `shop-tags` model in a local Ollama, or are typed by the shopkeeper.
Both go through the same cleaning rules (research.md §2). `search_text` joins the item's name,
description and tags into one lower-case string that PostgreSQL's pg_trgm searches with typos.
"""

import json
import re
import socket
import urllib.error
import urllib.request
from typing import Any

from app.core.config import get_settings

LANGS = ("en", "hi", "gu", "hinglish", "gujlish")
MAX_TAG_LEN = 40
MAX_PER_LANG = 15

# The script each language group must be written in (spaces allowed between words).
_LATIN = re.compile(r"^[a-z0-9 .&'+/-]+$")
_SCRIPT = {
    "en": _LATIN,
    "hinglish": _LATIN,
    "gujlish": _LATIN,
    "hi": re.compile(r"^[ऀ-ॿ ]+$"),
    "gu": re.compile(r"^[઀-૿ ]+$"),
}
SCRIPT_NAMES = {
    "en": "English letters", "hinglish": "English letters", "gujlish": "English letters",
    "hi": "Hindi (Devanagari) letters", "gu": "Gujarati letters",
}

# Must match the system prompt the model was trained with (finetune/scripts/build-dataset.ps1).
SYSTEM_PROMPT = (
    "You create search tags for products in a local shop app in Gujarat, India. Return only a JSON "
    "object with keys en, hi, hinglish, gu, gujlish. hi is Devanagari script, gu is Gujarati script. "
    "hinglish and gujlish are the same Hindi and Gujarati words written in English letters, with "
    "common spelling variants. Use everyday market words."
)

_SPACES = re.compile(r"\s+")


class TagGeneratorError(Exception):
    """The model could not be reached, was too slow, or returned nothing usable."""


def normalize(text: str) -> str:
    """Trim, collapse spaces and lower-case (lower() leaves Indic scripts unchanged)."""
    return _SPACES.sub(" ", text).strip().lower()


def tag_problem(lang: str, tag: str) -> str | None:
    """Why a (normalized) tag is not allowed in this language group, or None if it is fine."""
    if not tag:
        return "Tags can't be empty"
    if len(tag) > MAX_TAG_LEN:
        return f"Keep each tag to {MAX_TAG_LEN} characters"
    if not _SCRIPT[lang].match(tag):
        return f"Use only {SCRIPT_NAMES[lang]} here"
    return None


def empty_tags() -> dict[str, list[str]]:
    return {lang: [] for lang in LANGS}


def clean_tags(raw: Any) -> dict[str, list[str]]:
    """Keep only valid, unique tags in the five groups, silently dropping the rest (for model output)."""
    out = empty_tags()
    if not isinstance(raw, dict):
        return out
    for lang in LANGS:
        values = raw.get(lang)
        if isinstance(values, str):
            values = [values]
        if not isinstance(values, list):
            continue
        for value in values:
            if not isinstance(value, str):
                continue
            tag = normalize(value)
            if tag_problem(lang, tag) is None and tag not in out[lang] and len(out[lang]) < MAX_PER_LANG:
                out[lang].append(tag)
    return out


def full_tags(tags: dict[str, list[str]] | None) -> dict[str, list[str]]:
    """Stored tags with all five keys present."""
    tags = tags or {}
    return {lang: list(tags.get(lang) or []) for lang in LANGS}


def build_search_text(name: str | None, description: str | None, tags: dict[str, list[str]] | None) -> str:
    parts = [name or "", description or ""]
    for lang in LANGS:
        parts.extend((tags or {}).get(lang) or [])
    return normalize(" ".join(parts))


def generate_tags(name: str, category: str, description: str | None = None) -> dict[str, list[str]]:
    """Ask the local tag model for tags. Raises TagGeneratorError on any failure."""
    settings = get_settings()
    user = f"Product: {name.strip()}\nCategory: {category}"
    if description and description.strip():
        # The model was trained on name + category only; a short description just adds context.
        user = f"Product: {name.strip()} ({description.strip()[:120]})\nCategory: {category}"
    body = {
        "model": settings.tag_model,
        "stream": False,
        "format": "json",
        "keep_alive": "30m",
        "options": {"temperature": 0, "num_predict": 400},
        "messages": [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": user}],
    }
    request = urllib.request.Request(
        settings.ollama_url.rstrip("/") + "/api/chat",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=settings.tag_timeout_seconds) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except (TimeoutError, socket.timeout) as exc:
        raise TagGeneratorError("The tag generator took too long") from exc
    except (urllib.error.URLError, ConnectionError, OSError, ValueError) as exc:
        raise TagGeneratorError(f"The tag generator is not reachable: {exc}") from exc

    content = (payload.get("message") or {}).get("content") or ""
    try:
        tags = clean_tags(json.loads(content))
    except ValueError as exc:
        raise TagGeneratorError("The tag generator returned broken output") from exc
    if not any(tags.values()):
        raise TagGeneratorError("The tag generator returned no usable tags")
    return tags
