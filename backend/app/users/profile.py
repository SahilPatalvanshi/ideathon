"""Optional profile details (spec 010): allowed values and checks shared by schemas and seed."""

from datetime import date

from app.catalog.categories import CATEGORIES

GENDERS = {"female": "Female", "male": "Male", "non_binary": "Non-binary", "prefer_not": "Prefer not to say"}
LANGUAGES = {"en": "English", "hi": "Hindi", "gu": "Gujarati"}
INTEREST_SLUGS = tuple(c.slug for c in CATEGORIES)
MAX_INTERESTS = 5
MIN_AGE = 13

# Age bands for audience charts (spec 010 FR-004), as (key, label, lowest age, highest age).
AGE_GROUPS: list[tuple[str, str, int, int]] = [
    ("u18", "Under 18", 0, 17),
    ("18-24", "18–24", 18, 24),
    ("25-34", "25–34", 25, 34),
    ("35-44", "35–44", 35, 44),
    ("45-54", "45–54", 45, 54),
    ("55+", "55+", 55, 200),
]


def age_on(born: date, today: date) -> int:
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


def check_gender(value: str | None) -> str | None:
    if value is not None and value not in GENDERS:
        raise ValueError("Choose one of the listed options")
    return value


def check_language(value: str | None) -> str | None:
    if value is not None and value not in LANGUAGES:
        raise ValueError("Choose English, Hindi or Gujarati")
    return value


def check_date_of_birth(value: date | None) -> date | None:
    if value is None:
        return None
    today = date.today()
    if value > today or age_on(value, today) < MIN_AGE or value.year < 1900:
        raise ValueError("Enter a real date of birth (13 or older)")
    return value


def check_interests(value: list[str] | None) -> list[str] | None:
    if value is None:
        return None
    unique = list(dict.fromkeys(v.strip() for v in value if v.strip()))
    if len(unique) > MAX_INTERESTS:
        raise ValueError(f"Pick up to {MAX_INTERESTS} interests")
    unknown = [v for v in unique if v not in INTEREST_SLUGS]
    if unknown:
        raise ValueError("Pick interests from the list")
    return unique
