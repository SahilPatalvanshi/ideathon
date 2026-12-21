"""Customer reel feed order (spec 006 FR-011): nearest shops first in distance bands, newest inside a band."""

from collections.abc import Sequence

from app.geo import haversine_m
from app.models import Reel

# Upper edges of the bands in metres; anything farther (or a shop without a pin) is the last band.
BANDS = (2_000, 5_000, 10_000)


def band(distance_m: float | None) -> int:
    if distance_m is None:
        return len(BANDS)
    for index, edge in enumerate(BANDS):
        if distance_m <= edge:
            return index
    return len(BANDS)


def order_reels(
    reels: Sequence[Reel], latitude: float | None, longitude: float | None
) -> tuple[list[Reel], dict[int, int | None]]:
    """Sort reels for the feed and return each reel's shop distance (None without a location)."""
    distances: dict[int, int | None] = {}
    for reel in reels:
        shop = reel.shop
        if latitude is not None and longitude is not None and shop.latitude is not None and shop.longitude is not None:
            distances[reel.id] = round(haversine_m(latitude, longitude, shop.latitude, shop.longitude))
        else:
            distances[reel.id] = None

    located = latitude is not None and longitude is not None

    def key(reel: Reel):
        newest = (-reel.created_at.timestamp(), -reel.id)
        return (band(distances[reel.id]), *newest) if located else newest

    return sorted(reels, key=key), distances
