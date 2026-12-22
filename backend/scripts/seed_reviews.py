"""Dummy star ratings and reviews for the shops, written by the demo customers only.

scripts/seed.py calls this for the demo shops. To add them to every shop already in the local
database without re-seeding the rest, run from the backend folder:

    uv run python -m scripts.seed_reviews

Safe to run again: a shop that already has a review by a demo customer is skipped. Never run this
against production.
"""

import random
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models import Role, Shop, ShopReview, User

DEMO_EMAILS = "customer%@example.com"

ANY = {
    5: ["Loved it! Will definitely come again.", "Best in the area, highly recommended.", "Bahut badhiya experience, staff is very polite.",
        "Great service and fair prices.", "Got the offer exactly as shown in the app. Very happy!"],
    4: ["Good overall, a little crowded on weekends.", "Achha hai, value for money.", "Nice place and helpful staff.",
        "Good experience. Parking is a bit difficult."],
    3: ["Okay okay. Nothing special, but fine.", "Average experience, service was slow.", "Theek hai, prices could be lower."],
    2: ["Had to wait too long.", "Expected better for this price."],
    1: ["Not a good experience. Staff didn't listen."],
}
BY_CATEGORY = {
    "food-restaurants": {5: ["Food was fresh and really tasty!", "Khana ekdum mast, family ke saath zaroor jao."], 4: ["Tasty food, portions could be bigger."], 3: ["Taste was fine but the food came late."], 2: ["Food was cold when it reached the table."]},
    "fashion-footwear": {5: ["Lovely collection and perfect fitting.", "Quality is top class, colours same as the photos."], 4: ["Good variety, liked the new collection."], 3: ["Design is nice but my size wasn't available."], 2: ["Exchange took too long."]},
    "salon-beauty": {5: ["Very clean salon, loved my haircut!", "Stylist understood exactly what I wanted."], 4: ["Relaxing facial, neat and clean place."], 3: ["Haircut was okay, had to wait despite booking."], 2: ["Appointment started 40 minutes late."]},
    "car-bike-service": {5: ["My bike feels brand new after the service.", "Honest mechanic, explained every charge."], 4: ["Good wash and on-time delivery."], 3: ["Work was fine but delivery was a day late."], 2: ["Final bill was more than the estimate."]},
    "health-fitness": {5: ["Trainers are very supportive, seeing results already!", "Clean equipment and great energy."], 4: ["Good gym, busy in the evening."], 3: ["Equipment is okay, AC could be better."], 2: ["Too crowded at peak hours."]},
}


def seed_reviews(db: Session, customers: list[User], shops: list[Shop]) -> int:
    """5 to 18 ratings per shop, most of them good; about one in four has no message."""
    done = set(db.scalars(select(ShopReview.shop_id).where(ShopReview.user_id.in_([c.id for c in customers]))))
    now = datetime.now(UTC)
    added = 0
    for shop in shops:
        if shop.id in done:
            continue
        rng = random.Random(f"reviews:{shop.name}")
        # Some shops are loved, some are average, so the ratings differ from shop to shop.
        weights = rng.choice([(1, 1, 3, 25, 70), (1, 2, 8, 39, 50), (3, 5, 17, 45, 30), (6, 12, 32, 32, 18)])
        special = BY_CATEGORY.get(shop.category.slug if shop.category else "", {})
        unused = {stars: rng.sample(texts, len(texts)) for stars in ANY for texts in [ANY[stars] + special.get(stars, [])]}
        for customer in rng.sample(customers, min(len(customers), rng.randint(5, 18))):
            stars = rng.choices((1, 2, 3, 4, 5), weights=weights)[0]
            # Each message at most once per shop.
            body = unused[stars].pop() if unused[stars] and rng.random() < 0.75 else None
            when = now - timedelta(minutes=rng.randint(60, 120 * 24 * 60))
            db.add(ShopReview(shop_id=shop.id, user_id=customer.id, stars=stars, body=body, created_at=when, updated_at=when))
            added += 1
    db.flush()
    return added


def main() -> None:
    with SessionLocal() as db:
        customers = list(db.scalars(
            select(User).where(User.role == Role.CUSTOMER, User.email.like(DEMO_EMAILS)).order_by(User.id)
        ))
        if not customers:
            print("No demo customers yet. Run: uv run python -m scripts.seed")
            return
        added = seed_reviews(db, customers, list(db.scalars(select(Shop).order_by(Shop.id))))
        db.commit()
    print(f"Added {added} dummy shop reviews.")


if __name__ == "__main__":
    main()
