"""The five shop categories (spec 005 FR-001, FR-002).

The `categories` table holds name, slug, icon, kind and sort order so shops can point at a row.
The rest (examples, offer ideas, suggested detail-row titles) is fixed copy kept here, read by the
API and the demo seed alike.
"""

from dataclasses import dataclass, field
from typing import Any, Literal

from app.offers.types import OfferType as T

Kind = Literal["product", "service"]


@dataclass(frozen=True)
class OfferIdea:
    title: str
    offer_type: T
    details: dict[str, Any]


@dataclass(frozen=True)
class CategoryDef:
    slug: str
    name: str
    icon: str  # lucide icon name, mapped on the frontend
    kind: Kind
    tagline: str
    examples: list[str]
    offer_ideas: list[OfferIdea]
    row_suggestions: list[str] = field(default_factory=list)


CATEGORIES: list[CategoryDef] = [
    CategoryDef(
        slug="food-restaurants", name="Food & Restaurants", icon="utensils", kind="product",
        tagline="Thalis, snacks, sweets and bakes",
        examples=["Thali and meals", "Snacks", "Sweets", "Bakery items", "Today's specials"],
        offer_ideas=[
            OfferIdea("Combo meal", T.COMBO, {"includes": "Main course, drink and dessert", "price": 249,
                                              "usual_price": 320}),
            OfferIdea("Lunch deal", T.PERCENTAGE, {"percent": 15, "item": "lunch thalis"}),
            OfferIdea("Festival sweets offer", T.FESTIVAL, {"festival": "Diwali", "percent": 20}),
        ],
        row_suggestions=["Serves", "Veg / Non-veg", "Weight", "Spice level", "Available"],
    ),
    CategoryDef(
        slug="fashion-footwear", name="Fashion & Footwear", icon="shirt", kind="product",
        tagline="Clothes, shoes, bags and jewellery",
        examples=["Men's, women's and kids' clothes", "Shoes and sandals", "Bags", "Imitation jewellery"],
        offer_ideas=[
            OfferIdea("Season sale", T.UP_TO, {"max_percent": 50, "min_percent": 10}),
            OfferIdea("Buy 2 get 1", T.BUY_X_GET_Y, {"buy_qty": 2, "get_qty": 1}),
            OfferIdea("Festival discount", T.FESTIVAL, {"festival": "Navratri", "percent": 30}),
        ],
        row_suggestions=["Size", "Colour", "Material", "Brand", "For"],
    ),
    CategoryDef(
        slug="salon-beauty", name="Salon & Beauty", icon="scissors", kind="service",
        tagline="Hair, skin, bridal and spa",
        examples=["Haircut", "Facial", "Bridal makeup", "Mehendi", "Spa"],
        offer_ideas=[
            OfferIdea("Bridal package", T.COMBO, {"includes": "Bridal makeup, hair styling and mehendi",
                                                  "price": 14999, "usual_price": 19999}),
            OfferIdea("First-visit discount", T.PERCENTAGE, {"percent": 20, "item": "your first visit"}),
            OfferIdea("Weekday deal", T.PERCENTAGE, {"percent": 15, "item": "Monday to Thursday bookings"}),
        ],
        row_suggestions=["Duration", "Includes", "For", "Stylist", "Book ahead"],
    ),
    CategoryDef(
        slug="car-bike-service", name="Car & Bike Service", icon="car", kind="service",
        tagline="Servicing, washing, tyres and batteries",
        examples=["Servicing", "Washing", "Puncture repair", "Oil change", "Battery and tyres"],
        offer_ideas=[
            OfferIdea("Free wash with servicing", T.FREE_GIFT, {"gift": "full wash", "min_bill": 1499}),
            OfferIdea("Seasonal check-up", T.SPECIAL_PRICE, {"item": "Monsoon check-up", "price": 299,
                                                             "usual_price": 499}),
            OfferIdea("Service package", T.COMBO, {"includes": "3 services in a year with free pick-up",
                                                   "price": 3999, "usual_price": 5200}),
        ],
        row_suggestions=["Duration", "Includes", "Vehicle", "Warranty", "Pick-up"],
    ),
    CategoryDef(
        slug="health-fitness", name="Health & Fitness", icon="dumbbell", kind="service",
        tagline="Gyms, yoga, Zumba and sports classes",
        examples=["Gym", "Yoga", "Zumba", "Sports classes"],
        offer_ideas=[
            OfferIdea("Free trial", T.FOOD_EXPERIENCE, {"package": "3-day free trial"}),
            OfferIdea("Annual membership discount", T.PERCENTAGE, {"percent": 25, "item": "annual membership"}),
            OfferIdea("Couple or group offer", T.GROUP, {"mode": "pay_for", "group_size": 2, "pay_for": 1,
                                                         "group_label": "couple"}),
        ],
        row_suggestions=["Duration", "Timings", "Sessions", "For", "Trainer"],
    ),
]

BY_SLUG: dict[str, CategoryDef] = {c.slug: c for c in CATEGORIES}

# Old (spec 001-004) category slugs → the new one they fold into; None means no match.
OLD_TO_NEW: dict[str, str | None] = {
    "shoes": "fashion-footwear",
    "clothes": "fashion-footwear",
    "accessories": "fashion-footwear",
    "food-cafes": "food-restaurants",
    "beauty": "salon-beauty",
    "salon-spa": "salon-beauty",
    "electronics": None,
    "home-kitchen": None,
    "gaming-fun": None,
}
