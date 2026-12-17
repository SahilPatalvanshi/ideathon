"""Great-circle distance on stored shop coordinates (spec 004 FR-004)."""

from math import asin, cos, degrees, radians, sin, sqrt

EARTH_RADIUS_M = 6_371_008.8  # mean Earth radius


def haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Distance in metres between two points given in degrees."""
    phi1, phi2 = radians(lat1), radians(lat2)
    d_phi = phi2 - phi1
    d_lambda = radians(lng2 - lng1)
    a = sin(d_phi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(d_lambda / 2) ** 2
    return 2 * EARTH_RADIUS_M * asin(min(1.0, sqrt(a)))


def bounding_box(lat: float, lng: float, radius_m: float) -> tuple[float, float, float, float]:
    """(min_lat, max_lat, min_lng, max_lng) that contains every point within radius_m.

    Only a cheap pre-filter for SQL; the exact check is haversine_m. The longitude span uses the
    circle's true widest point (asin(sin(d) / cos(lat))), plus 0.1% slack for float rounding.
    """
    angular = radius_m / EARTH_RADIUS_M * 1.001
    d_lat = degrees(angular)
    ratio = sin(angular) / max(cos(radians(lat)), 1e-9)
    d_lng = 180.0 if ratio >= 1 else degrees(asin(ratio))
    return lat - d_lat, lat + d_lat, lng - d_lng, lng + d_lng
