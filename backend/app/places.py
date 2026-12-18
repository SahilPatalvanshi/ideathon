"""Area names for the Nearby map, from OpenStreetMap's free Nominatim service (spec 004 US6).

Nominatim's usage policy asks for an identifying User-Agent, at most one request per second and
caching of results, so every call goes through this module: answers are cached in memory and
upstream calls are spaced at least one second apart.
"""

import json
import threading
import time
from collections import OrderedDict
from dataclasses import dataclass
from typing import Any
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from app.core.config import get_settings

USER_AGENT = "ShopNear/0.1 (local shop discovery web app)"
TIMEOUT_S = 6
MIN_INTERVAL_S = 1.0
CACHE_SIZE = 512


class PlaceLookupError(Exception):
    """The place service could not be reached or answered with an error."""


@dataclass(frozen=True)
class Place:
    label: str
    area: str | None
    city: str | None
    latitude: float
    longitude: float


_lock = threading.Lock()
_last_call = 0.0
_cache: "OrderedDict[str, Any]" = OrderedDict()

AREA_KEYS = ("suburb", "neighbourhood", "quarter", "city_district", "residential", "village", "hamlet", "town")
CITY_KEYS = ("city", "town", "municipality", "state_district", "county", "state")


def _fetch(path: str, params: dict[str, str]) -> Any:
    """GET a Nominatim endpoint as JSON, cached and rate limited."""
    global _last_call
    url = f"{get_settings().geocoder_url.rstrip('/')}/{path}?{urlencode(params)}"
    with _lock:
        if url in _cache:
            _cache.move_to_end(url)
            return _cache[url]
        wait = MIN_INTERVAL_S - (time.monotonic() - _last_call)
        if wait > 0:
            time.sleep(wait)
        _last_call = time.monotonic()
        try:
            req = Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "en"})
            with urlopen(req, timeout=TIMEOUT_S) as res:  # noqa: S310 (fixed https host from settings)
                data = json.load(res)
        except (URLError, TimeoutError, ValueError, OSError) as exc:
            raise PlaceLookupError(str(exc)) from exc
        _cache[url] = data
        if len(_cache) > CACHE_SIZE:
            _cache.popitem(last=False)
        return data


def _place(item: dict[str, Any], *, with_name: bool = False) -> Place | None:
    try:
        lat, lng = float(item["lat"]), float(item["lon"])
    except (KeyError, TypeError, ValueError):
        return None
    address = item.get("address") or {}
    area = next((address[k] for k in AREA_KEYS if address.get(k)), None)
    city = next((address[k] for k in CITY_KEYS if address.get(k) and address[k] != area), None)
    name = (item.get("name") or "").strip() if with_name else ""
    parts = [p for p in (name if name not in (area, city) else None, area, city) if p]
    label = ", ".join(parts) if parts else (item.get("display_name") or "").split(",")[0].strip()
    if not label:
        return None
    return Place(label=label, area=area, city=city, latitude=round(lat, 6), longitude=round(lng, 6))


def reverse(latitude: float, longitude: float) -> Place | None:
    """The area around a point, e.g. "Satellite, Ahmedabad". Coordinates are rounded to ~100 m."""
    data = _fetch("reverse", {
        "format": "jsonv2", "lat": f"{latitude:.3f}", "lon": f"{longitude:.3f}",
        "zoom": "16", "addressdetails": "1",
    })
    if not isinstance(data, dict) or "error" in data:
        return None
    place = _place(data)
    # Keep the customer's own point, not the centre of the area that was found.
    return Place(place.label, place.area, place.city, latitude, longitude) if place else None


def search(query: str, limit: int = 6) -> list[Place]:
    """Areas, landmarks or addresses matching the text."""
    params = {"format": "jsonv2", "q": query, "addressdetails": "1", "limit": str(limit)}
    countries = get_settings().geocoder_countries.strip()
    if countries:
        params["countrycodes"] = countries
    data = _fetch("search", params)
    if not isinstance(data, list):
        return []
    places, seen = [], set()
    for item in data:
        place = _place(item, with_name=True) if isinstance(item, dict) else None
        if place and place.label not in seen:
            seen.add(place.label)
            places.append(place)
    return places
