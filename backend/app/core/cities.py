"""Cities a user can pick at signup (spec 015 FR-010). Add more here; the frontend mirrors this list."""

CITIES: tuple[str, ...] = (
    "Ahmedabad",
    "Gandhinagar",
    "Vadodara",
    "Surat",
    "Rajkot",
    "Bhavnagar",
    "Jamnagar",
    "Anand",
    "Mehsana",
    "Mumbai",
    "Pune",
    "Delhi",
    "Bengaluru",
)

DEFAULT_CITY = "Ahmedabad"


def check_city(value: str | None) -> str | None:
    """Normalise a city to its listed spelling, or raise ValueError."""
    if value is None:
        return None
    wanted = value.strip().lower()
    for city in CITIES:
        if city.lower() == wanted:
            return city
    raise ValueError("Choose a city from the list")


# Rough bounds of each city for the map's "In the city" filter (spec 017), as
# (min_lat, max_lat, min_lng, max_lng). Ahmedabad matches app/catalog/service_area.py.
CITY_BOUNDS: dict[str, tuple[float, float, float, float]] = {
    "Ahmedabad": (22.90, 23.17, 72.45, 72.72),
    "Gandhinagar": (23.15, 23.30, 72.58, 72.72),
    "Vadodara": (22.22, 22.40, 73.10, 73.27),
    "Surat": (21.08, 21.27, 72.73, 72.92),
    "Rajkot": (22.23, 22.36, 70.72, 70.87),
    "Bhavnagar": (21.71, 21.81, 72.08, 72.20),
    "Jamnagar": (22.42, 22.51, 70.01, 70.12),
    "Anand": (22.53, 22.60, 72.91, 73.00),
    "Mehsana": (23.56, 23.64, 72.34, 72.42),
    "Mumbai": (18.89, 19.28, 72.77, 72.99),
    "Pune": (18.42, 18.64, 73.74, 73.98),
    "Delhi": (28.40, 28.88, 76.84, 77.35),
    "Bengaluru": (12.83, 13.14, 77.46, 77.78),
}
