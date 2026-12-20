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
