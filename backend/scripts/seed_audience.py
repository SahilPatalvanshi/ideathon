"""Demo customers with profile details and 90 days of activity, so audience charts have data (spec 010).

Everything is invented and deterministic (fixed random seeds), so the demo looks the same each run.
Names are common Gujarati and Indian first names and surnames picked at random, not real people.
Nobody gets a face photo: demo customers show colourful initials instead.
"""

import random
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.catalog.categories import CATEGORIES
from app.core.cities import DEFAULT_CITY
from app.core.security import hash_password
from app.models import Offer, OfferView, Reel, ReelLike, ReelView, Role, Save, Shop, User

GENERATED_FROM = 7  # customer1..6 are hand-written in scripts/seed.py
GENERATED_COUNT = 150
DAYS = 90

# Hand-written details for customer1..6, as (gender, date of birth, interests, language, bio).
HAND_WRITTEN: dict[str, tuple[str, date, list[str], str, str | None]] = {
    "customer1": ("female", date(1998, 3, 14), ["fashion-footwear", "salon-beauty", "food-restaurants"], "gu",
                  "Weekend foodie, always hunting for sneaker deals."),
    "customer2": ("male", date(1994, 9, 2), ["car-bike-service", "health-fitness"], "en",
                  "Bike rides on Sundays, gym on weekdays."),
    "customer3": ("female", date(2002, 12, 21), ["salon-beauty", "fashion-footwear"], "hi", None),
    "customer4": ("male", date(1987, 6, 30), ["food-restaurants", "car-bike-service"], "gu",
                  "Dad of two, knows every pani puri stall in Bodakdev."),
    "customer5": ("female", date(1979, 1, 8), ["health-fitness", "food-restaurants"], "en", None),
    "customer6": ("prefer_not", date(2005, 7, 19), ["fashion-footwear"], "hi", "Students' budget, big plans."),
}

FEMALE = ["Aanya", "Diya", "Isha", "Kavya", "Krisha", "Mahi", "Meera", "Nisha", "Pooja", "Riya", "Sanya", "Shreya",
          "Tanvi", "Urvi", "Vidhi", "Zara", "Hetal", "Janvi", "Khushi", "Prachi", "Bhakti", "Foram", "Nidhi", "Ritu"]
MALE = ["Aarav", "Arjun", "Dhruv", "Harsh", "Jay", "Karan", "Kunal", "Manav", "Neel", "Parth", "Raj", "Rudra",
        "Sahil", "Tirth", "Vivek", "Yash", "Chirag", "Darshan", "Hardik", "Jignesh", "Meet", "Nirav", "Om", "Smit"]
NEUTRAL = ["Ari", "Kiran", "Noor", "Sam", "Shan"]
SURNAMES = ["Shah", "Patel", "Desai", "Joshi", "Trivedi", "Mehta", "Parikh", "Raval", "Bhatt", "Pandya", "Vyas",
            "Chauhan", "Solanki", "Thakkar", "Modi", "Dave", "Gandhi", "Rana", "Soni", "Panchal", "Iyer", "Khan"]
BIOS = [
    "Here for the best chai and the best deals.", "Gym, groceries, repeat.", "Shoe collector on a budget.",
    "Always looking for a good salon nearby.", "Weekend biryani hunter.", "Bike service every 3 months, no excuses.",
    "Festive shopping is my cardio.", "Trying every new cafe in the city.", "Student. Coffee. Offers.",
]

# (key, weight) for each detail. "none" means the customer left it empty.
GENDER_W = [("female", 45), ("male", 46), ("non_binary", 2), ("prefer_not", 3), ("none", 4)]
AGE_W = [((16, 17), 3), ((18, 24), 27), ((25, 34), 33), ((35, 44), 17), ((45, 54), 10), ((55, 70), 6), (None, 4)]
LANG_W = [("gu", 48), ("en", 30), ("hi", 17), ("none", 5)]
# Interest leanings: everyone likes food; small nudges by gender so charts aren't flat.
INTEREST_W = {
    "female": {"food-restaurants": 5, "fashion-footwear": 5, "salon-beauty": 5, "health-fitness": 3, "car-bike-service": 1},
    "male": {"food-restaurants": 5, "fashion-footwear": 3, "salon-beauty": 1, "health-fitness": 4, "car-bike-service": 5},
}
EVENT_W = [("offer_view", 56), ("reel_view", 30), ("like", 8), ("save", 6)]


def _pick(rng: random.Random, weighted: list[tuple[object, int]]):  # noqa: ANN202
    return rng.choices([k for k, _ in weighted], weights=[w for _, w in weighted])[0]


def _birth_date(rng: random.Random, today: date) -> date | None:
    band = _pick(rng, AGE_W)
    if band is None:
        return None
    low, high = band  # type: ignore[misc]
    age = rng.randint(low, high)
    return today - timedelta(days=365 * age + rng.randint(0, 364))


def _interests(rng: random.Random, gender: str | None) -> list[str]:
    weights = INTEREST_W.get(gender or "", {c.slug: 3 for c in CATEGORIES})
    slugs = list(weights)
    count = rng.choices([0, 1, 2, 3], weights=[8, 30, 40, 22])[0]
    chosen: list[str] = []
    while len(chosen) < count:
        slug = rng.choices(slugs, weights=[weights[s] for s in slugs])[0]
        if slug not in chosen:
            chosen.append(slug)
    return chosen


def apply_hand_written(customers: list[User]) -> None:
    for user in customers:
        key = user.email.split("@")[0]
        if key in HAND_WRITTEN:
            gender, born, interests, language, bio = HAND_WRITTEN[key]
            user.gender, user.date_of_birth, user.interests = gender, born, interests
            user.preferred_language, user.bio = language, bio


def generated_customers(db: Session, areas: list[str], domain: str, password: str, today: date) -> list[User]:
    """customer7..customer156 with a spread of gender, age, area, interests and language."""
    rng = random.Random(16)
    password_hash = hash_password(password)  # one hash for all: argon2 is slow on purpose
    now = datetime.now(UTC)
    users: list[User] = []
    for n in range(GENERATED_FROM, GENERATED_FROM + GENERATED_COUNT):
        email = f"customer{n}@{domain}"
        user = db.scalar(select(User).where(User.email == email)) or User(email=email)
        gender = _pick(rng, GENDER_W)
        gender = None if gender == "none" else gender
        first = rng.choice(FEMALE if gender == "female" else MALE if gender == "male" else NEUTRAL + FEMALE + MALE)
        user.full_name = f"{first} {rng.choice(SURNAMES)}"
        user.phone = f"98{rng.randint(20000000, 99999999)}" if rng.random() < 0.7 else None
        user.area = rng.choice(areas) if rng.random() < 0.94 else None
        user.city = DEFAULT_CITY
        user.role = Role.CUSTOMER
        user.is_active = True
        user.password_hash = password_hash
        user.gender = gender
        user.date_of_birth = _birth_date(rng, today)
        user.interests = _interests(rng, gender)
        language = _pick(rng, LANG_W)
        user.preferred_language = None if language == "none" else language
        user.bio = rng.choice(BIOS) if rng.random() < 0.35 else None
        user.photo_file = None
        # Joined over the last 120 days, more of them recently, so the signups chart grows.
        user.created_at = now - timedelta(days=int(120 * rng.random() ** 1.6), hours=rng.randint(0, 23))
        db.add(user)
        users.append(user)
    db.flush()
    return users


def _event_time(rng: random.Random, now: datetime) -> datetime:
    """A moment in the last 90 days: busier lately (the app is growing) and at weekends and evenings."""
    while True:
        days_ago = int(DAYS * rng.random() ** 1.4)
        moment = now - timedelta(days=days_ago)
        if moment.weekday() >= 5 or rng.random() < 0.75:
            break
    hour = rng.choices(range(24), weights=[1, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 5, 6, 8, 10, 11, 10, 7, 4, 2])[0]
    return moment.replace(hour=hour, minute=rng.randint(0, 59)) - timedelta(hours=5, minutes=30)


def seed_activity(db: Session, customers: list[User], generated: list[User], shops: list[Shop]) -> dict[str, int]:
    """Offer views, reel views, likes and saves by every demo customer over the last 90 days.

    customer1..6 keep the offer views and saves scripts/seed.py gives them (last 10 days) and get
    reel views and likes here; generated customers get everything here. Rerunning replaces it all.
    """
    rng = random.Random(90)
    now = datetime.now(UTC)
    everyone = customers + generated
    ids = [u.id for u in everyone]
    generated_ids = [u.id for u in generated]
    db.execute(delete(ReelView).where(ReelView.user_id.in_(ids)))
    db.execute(delete(ReelLike).where(ReelLike.user_id.in_(ids)))
    db.execute(delete(OfferView).where(OfferView.user_id.in_(generated_ids)))
    db.execute(delete(Save).where(Save.user_id.in_(generated_ids)))
    db.flush()

    offers_by_shop: dict[int, list[int]] = {}
    for shop_id, offer_id in db.execute(select(Offer.shop_id, Offer.id)):
        offers_by_shop.setdefault(shop_id, []).append(offer_id)
    reels_by_shop: dict[int, list[int]] = {}
    for shop_id, reel_id in db.execute(select(Reel.shop_id, Reel.id).where(Reel.status == "live")):
        reels_by_shop.setdefault(shop_id, []).append(reel_id)
    slug_of = {s.id: s.category.slug for s in shops}

    counts = {"offer_view": 0, "reel_view": 0, "like": 0, "save": 0}
    seen_reels: set[tuple[int, int]] = set()
    liked: set[tuple[int, int]] = set()
    saved: set[tuple[str, int, int]] = set()
    for user in everyone:
        is_generated = user in generated
        # Each person has a handful of favourite shops: nearby ones and ones matching their interests.
        # The hand-written showcase shops (the ones with reels) are the busiest.
        weights = [
            (4 if user.area and s.area == user.area else 1)
            * (3 if slug_of[s.id] in (user.interests or []) else 1)
            * (6 if s.id in reels_by_shop else 1)
            for s in shops
        ]
        favourites = rng.choices(shops, weights=weights, k=rng.randint(4, 10))
        for _ in range(rng.randint(15, 70)):
            shop = rng.choice(favourites)
            kind = _pick(rng, EVENT_W)
            at = _event_time(rng, now)
            reels = reels_by_shop.get(shop.id, [])
            offers = offers_by_shop.get(shop.id, [])
            if kind == "offer_view" and offers and is_generated:
                db.add(OfferView(offer_id=rng.choice(offers), user_id=user.id, viewed_at=at))
            elif kind in ("reel_view", "like") and reels:
                reel = rng.choice(reels)
                if (reel, user.id) not in seen_reels:
                    seen_reels.add((reel, user.id))
                    db.add(ReelView(reel_id=reel, user_id=user.id, created_at=at))
                    counts["reel_view"] += 1
                if kind == "like" and (reel, user.id) not in liked:
                    liked.add((reel, user.id))
                    db.add(ReelLike(reel_id=reel, user_id=user.id, created_at=at))
                else:
                    continue
            elif kind == "save" and is_generated:
                target = rng.choice(["shop", "reel", "offer"])
                target_id = (shop.id if target == "shop" else rng.choice(reels) if target == "reel" and reels
                             else rng.choice(offers) if target == "offer" and offers else None)
                if target_id is None or (target, target_id, user.id) in saved:
                    continue
                saved.add((target, target_id, user.id))
                db.add(Save(user_id=user.id, created_at=at, **{f"{target}_id": target_id}))
            else:
                continue
            counts[kind] += 1 if kind != "reel_view" else 0
    db.flush()

    # Keep each reel's counters at least as high as the people we just recorded.
    for reel in db.scalars(select(Reel)):
        views = sum(1 for r, _ in seen_reels if r == reel.id)
        likes = sum(1 for r, _ in liked if r == reel.id)
        reel.views = max(reel.views, views)
        reel.likes = max(reel.likes, likes)
    return counts
