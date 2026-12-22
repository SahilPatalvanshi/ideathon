"""Fill the database with dummy data for development.

Run from the backend folder:  uv run python -m scripts.seed

Safe to run again: rows are matched by email / name and updated in place, each demo shop's offers
are synced to the list below, offer dates move relative to today, and passwords are reset to the
documented dev passwords. NEVER run this against production.

All shops, people and Instagram handles are invented (handles end in ".demo"). The areas are real
Ahmedabad neighbourhoods so the demo feels local. The hand-written shops below have reels and cover
every offer type; scripts/seed_ahmedabad.py adds about 67 more across the city (spec 005), and every
shop gets a catalog of products or services.
"""

import json
import random
from datetime import UTC, date, datetime, timedelta
from typing import Any
from pathlib import Path
from urllib.parse import quote_plus

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.catalog.categories import CATEGORIES
from app.core.cities import DEFAULT_CITY
from app.core.security import hash_password
from app.db import SessionLocal
from app.models import CatalogItem, Category, Offer, OfferView, Reel, ReelComment, ReelProduct, Role, Save, Shop, User
from app.offers.types import OfferType as T
from app.offers.types import validate_details
from scripts.seed_ahmedabad import HAND_WRITTEN_POOL, catalog_for, generated_merchants
from scripts.catalog_photos import photo_url_for
from scripts.seed_reviews import seed_reviews
from scripts.seed_audience import GENERATED_COUNT, apply_hand_written, generated_customers, seed_activity

DEMO_SECONDS = 12.0  # length of each generated demo clip (scripts/demo_videos.py)
DOMAIN = "example.com"  # reserved for examples; .local is rejected by email validation
# One password for every demo account (spec 009 FR-009).
DEMO_PASSWORD = "Test@1234"
PASSWORDS = {Role.ADMIN: DEMO_PASSWORD, Role.MERCHANT: DEMO_PASSWORD, Role.CUSTOMER: DEMO_PASSWORD}


ADMINS = [("admin", "Aarav Mehta", "9800000001", "Navrangpura")]

CUSTOMERS = [
    ("customer1", "Priya Shah", "9810000001", "Satellite"),
    ("customer2", "Rohan Patel", "9810000002", "Vastrapur"),
    ("customer3", "Sneha Desai", "9810000003", "Maninagar"),
    ("customer4", "Kabir Joshi", "9810000004", "Bodakdev"),
    ("customer5", "Isha Trivedi", "9810000005", "Navrangpura"),
    ("customer6", "Dev Raval", "9810000006", "Paldi"),
]


def offer(
    offer_type: T, details: dict[str, Any], title: str, start: int, end: int,
    terms: str | None = None, badge: str | None = None, description: str | None = None,
) -> dict[str, Any]:
    """One demo offer. `start` and `end` are day offsets from today."""
    return {"type": offer_type, "details": details, "title": title, "start": start, "end": end,
            "terms": terms, "badge": badge, "description": description}


# Each merchant owns one shop. Reels: (caption, views, likes, index into that shop's offers or None).
MERCHANTS: list[dict[str, Any]] = [
    {
        "key": "merchant1", "name": "Rakesh Agarwal", "phone": "9820000001",
        "shop": {
            "name": "StepUp Footwear", "category": "fashion-footwear", "area": "Satellite",
            "address": "12, Shivalik Arcade, Satellite Road, Ahmedabad 380015",
            "lat": 23.0300, "lng": 72.5100, "hours": "10:00 AM - 9:30 PM, closed Tuesday",
            "instagram": "stepup.footwear.demo",
            "description": "Sneakers, formal shoes and kids' footwear from top brands at local prices.",
        },
        "offers": [
            offer(T.PERCENTAGE, {"percent": 20, "item": "new sneakers"}, "Flat 20% off on new sneakers", -3, 4,
                  "Not valid with other offers."),
            offer(T.BUY_X_GET_Y, {"buy_qty": 1, "get_qty": 1, "item": "pairs of sports socks"},
                  "Buy 1 Get 1 on sports socks", -1, 10),
            offer(T.FESTIVAL, {"festival": "Diwali", "percent": 30}, "Diwali shoe sale", -60, -40),
        ],
        "reels": [
            ("New white sneakers just arrived!", 1840, 212, 0),
            ("Running shoes for every budget", 960, 88, None),
            ("Kids' school shoes collection", 520, 41, 2),
        ],
    },
    {
        "key": "merchant2", "name": "Meera Iyer", "phone": "9820000002",
        "shop": {
            "name": "Threads & Co.", "category": "fashion-footwear", "area": "Vastrapur",
            "address": "G-4, Lake View Plaza, Vastrapur, Ahmedabad 380054",
            "lat": 23.0395, "lng": 72.5290, "hours": "11:00 AM - 9:00 PM",
            "instagram": "threadsandco.demo",
            "description": "Ethnic and western wear for women and men. Custom tailoring available.",
        },
        "offers": [
            offer(T.FESTIVAL, {"festival": "New Year", "percent": 50, "is_up_to": True},
                  "New Year sale on winter wear", -2, 14, "Selected styles only."),
            offer(T.UP_TO, {"max_percent": 40, "min_percent": 10}, "Winter jackets 10% to 40% off", 0, 7),
            offer(T.FESTIVAL, {"festival": "Navratri", "percent": 35}, "Navratri chaniya choli sale", -80, -55),
        ],
        "reels": [
            ("Winter jacket try-on", 2410, 305, 1),
            ("5 ways to style a white kurti", 1330, 190, 0),
        ],
    },
    {
        "key": "merchant3", "name": "Imran Sheikh", "phone": "9820000003",
        "shop": {
            "name": "Speedline Car Care", "category": "car-bike-service", "area": "Navrangpura",
            "address": "Behind CG Square, Navrangpura, Ahmedabad 380009",
            "lat": 23.0330, "lng": 72.5600, "hours": "9:00 AM - 8:00 PM, closed Sunday",
            "instagram": "speedline.demo",
            "description": "Multi-brand car servicing, AC repair and free pick-up within 8 km.",
        },
        "offers": [
            offer(T.FLAT, {"amount": 500, "min_bill": 3000}, "₹500 off on car servicing", -1, 6),
            offer(T.FREE_DELIVERY, {"min_order": 999, "coverage": "within 8 km"}, "Free pick-up and drop", -10, 30),
        ],
        "reels": [
            ("What happens in a 40-point car check", 3120, 402, 0),
            ("Monsoon car care in 60 seconds", 1150, 97, None),
        ],
    },
    {
        "key": "merchant4", "name": "Nisha Kapoor", "phone": "9820000004",
        "shop": {
            "name": "Glam Corner", "category": "fashion-footwear", "area": "Maninagar",
            "address": "8, Kankaria Road, Maninagar, Ahmedabad 380008",
            "lat": 22.9960, "lng": 72.6030, "hours": "10:00 AM - 8:30 PM",
            "instagram": "glamcorner.demo",
            "description": "Handbags, watches, sunglasses and handmade jewellery.",
        },
        "offers": [
            offer(T.UP_TO, {"max_percent": 70}, "Handbag clearance up to 70% off", -4, 3),
            offer(T.FREE_GIFT, {"gift": "jewellery pouch", "min_bill": 1499}, "Free jewellery pouch", -2, 12),
            offer(T.PERCENTAGE, {"percent": 45, "item": "sunglasses"}, "Summer sunglasses clearance", -90, -70),
        ],
        "reels": [
            ("Party-wear clutches under 999", 870, 120, 0),
            ("Handmade oxidised jewellery", 640, 73, 1),
        ],
    },
    {
        "key": "merchant5", "name": "Harsh Thakkar", "phone": "9820000005",
        "shop": {
            "name": "Kapda Bazaar Menswear", "category": "fashion-footwear", "area": "CG Road",
            "address": "14, Super Mall Lane, C.G. Road, Ahmedabad 380009",
            "lat": 23.0280, "lng": 72.5580, "hours": "10:30 AM - 9:30 PM",
            "instagram": "kapdabazaar.demo",
            "description": "Shirts, tees and jeans for men at wholesale-style prices.",
        },
        "offers": [
            offer(T.QUANTITY, {"quantity": 3, "price": 999, "item": "T-shirts"}, "Any 3 T-shirts for ₹999", -2, 12,
                  "Mix and match colours. No exchange on offer items."),
            offer(T.QUANTITY, {"quantity": 7, "price": 1000, "item": "shirts"}, "7 shirts for ₹1,000", -1, 5,
                  "Selected rack only, while stocks last."),
            offer(T.LUCKY_DRAW, {"prize": "Royal Enfield ride weekend", "min_bill": 1000},
                  "Lucky draw on every ₹1,000 bill", -5, 20, "Winner announced on our Instagram."),
        ],
        "reels": [
            ("3 tees for ₹999: see the colours", 4210, 512, 0),
            ("7 shirts for ₹1,000 haul", 2980, 377, 1),
        ],
    },
    {
        "key": "merchant6", "name": "Kavya Mehta", "phone": "9820000006",
        "shop": {
            "name": "Rang Kurti House", "category": "fashion-footwear", "area": "Law Garden",
            "address": "Stall 22, Law Garden Night Market, Ellisbridge, Ahmedabad 380006",
            "lat": 23.0258, "lng": 72.5573, "hours": "4:00 PM - 11:00 PM",
            "instagram": "rangkurti.demo",
            "description": "Hand-block printed kurtas, dupattas and chaniya cholis.",
        },
        "offers": [
            offer(T.SPECIAL_PRICE, {"item": "Branded cotton kurtas", "price": 399, "usual_price": 599},
                  "Branded kurtas from ₹399", -3, 9, "Prices from ₹399 to ₹599 depending on the design."),
            offer(T.BUY_X_GET_Y, {"buy_qty": 2, "get_qty": 1, "item": "dupattas"}, "Buy 2 dupattas, get 1 free", 0, 15),
        ],
        "reels": [("New block-print kurtas at Law Garden", 1760, 240, 0)],
    },
    {
        "key": "merchant7", "name": "Yash Pandya", "phone": "9820000007",
        "shop": {
            "name": "Chai Adda Café", "category": "food-restaurants", "area": "Prahlad Nagar",
            "address": "3, Corporate Road, Prahlad Nagar, Ahmedabad 380015",
            "lat": 23.0120, "lng": 72.5100, "hours": "8:00 AM - 12:00 AM",
            "instagram": "chaiadda.demo",
            "description": "Masala chai, cold coffee, maggi and late-night snacks.",
        },
        "offers": [
            offer(T.SPECIAL_PRICE, {"item": "Cold coffee or mocktail", "price": 99, "usual_price": 180},
                  "Cold coffee or mocktail at ₹99", -1, 10, "Before 6 PM."),
            offer(T.SOCIAL, {"action": "Show this reel", "reward": "50% off", "coupon_code": "REEL50"},
                  "Show this reel, get 50% off", -2, 6, "One coupon per table. Maximum discount ₹200."),
        ],
        "reels": [("₹99 cold coffee hits different", 5230, 801, 1)],
    },
    {
        "key": "merchant8", "name": "Aditya Rao", "phone": "9820000008",
        "shop": {
            "name": "Slice Street Pizzeria", "category": "food-restaurants", "area": "Bodakdev",
            "address": "11, Judges Bungalow Road, Bodakdev, Ahmedabad 380054",
            "lat": 23.0390, "lng": 72.5070, "hours": "12:00 PM - 11:30 PM",
            "instagram": "slicestreet.demo",
            "description": "Wood-fired pizzas, garlic bread and shakes. Dine-in and delivery.",
        },
        "offers": [
            offer(T.BUY_X_GET_Y, {"buy_qty": 1, "get_qty": 1, "item": "medium pizzas"},
                  "Buy 1 Get 1 on medium pizzas", -1, 8, "Tuesdays and Wednesdays. Free pizza of equal or lower value."),
            offer(T.COMBO, {"includes": "Medium pizza + garlic bread + cold drink", "price": 449, "usual_price": 620},
                  "Pizza meal combo ₹449", -3, 21),
            offer(T.FREE_DELIVERY, {"min_order": 399}, "Free delivery on orders above ₹399", 3, 30),
        ],
        "reels": [("BOGO pizza night!", 3890, 455, 0)],
    },
    {
        "key": "merchant9", "name": "Bhavna Solanki", "phone": "9820000009",
        "shop": {
            "name": "Thali Ghar", "category": "food-restaurants", "area": "Navrangpura",
            "address": "Near Stadium Cross Road, Navrangpura, Ahmedabad 380009",
            "lat": 23.0370, "lng": 72.5550, "hours": "11:30 AM - 3:30 PM, 7:00 PM - 11:00 PM",
            "instagram": "thalighar.demo",
            "description": "Unlimited Gujarati and Kathiyawadi thali, served hot.",
        },
        "offers": [
            offer(T.FOOD_EXPERIENCE, {"package": "Unlimited Gujarati thali", "price": 349},
                  "Unlimited Gujarati thali ₹349", -5, 25, "Lunch only, Monday to Friday."),
            offer(T.GROUP, {"mode": "package", "group_size": 4, "group_label": "Family", "price": 1199},
                  "Family of 4 thali at ₹1,199", -2, 14, "Two kids under 10 count as one adult."),
        ],
        "reels": [("Unlimited thali refill after refill", 2650, 389, 0)],
    },
    {
        "key": "merchant10", "name": "Rahul Chauhan", "phone": "9820000010",
        "shop": {
            "name": "Level Up Fitness Club", "category": "health-fitness", "area": "SG Highway",
            "address": "2nd floor, Iscon Arcade, S.G. Highway, Ahmedabad 380054",
            "lat": 23.0300, "lng": 72.5070, "hours": "5:30 AM - 10:30 PM",
            "instagram": "levelupfitness.demo",
            "description": "Gym, CrossFit and Zumba batches with certified trainers.",
        },
        "offers": [
            offer(T.GROUP, {"mode": "pay_for", "group_size": 3, "pay_for": 2}, "Join as 3, pay for 2", -1, 10,
                  "On quarterly and annual memberships."),
            offer(T.GROUP, {"mode": "package", "group_size": 2, "group_label": "Couple", "price": 2999},
                  "Couple monthly membership ₹2,999", 0, 20, "Both members join on the same day."),
            offer(T.FOOD_EXPERIENCE, {"package": "3-day free trial"},
                  "3-day free trial", -3, 30, "New members only. Bring a photo ID."),
        ],
        "reels": [("Leg day with the squad", 3340, 420, 0), ("Couple workout ideas", 2210, 365, 1)],
    },
    {
        "key": "merchant11", "name": "Tanvi Parikh", "phone": "9820000011",
        "shop": {
            "name": "Glow Studio Salon", "category": "salon-beauty", "area": "Satellite",
            "address": "5, Ratnam Complex, Satellite, Ahmedabad 380015",
            "lat": 23.0270, "lng": 72.5150, "hours": "10:00 AM - 8:00 PM, closed Monday",
            "instagram": "glowstudio.demo",
            "description": "Hair, skin and nail care for women and men.",
        },
        "offers": [
            offer(T.VOUCHER, {"mode": "next_visit", "next_visit_percent": 20}, "20% off on your next visit", -4, 20,
                  "Next visit within 30 days."),
            offer(T.SOCIAL, {"action": "Follow us on Instagram", "reward": "free hair spa", "coupon_code": "GLOWSPA"},
                  "Follow us, get a free hair spa", -1, 12, "With any haircut."),
        ],
        "reels": [("Bridal makeup before and after", 1980, 330, None)],
    },
    {
        "key": "merchant12", "name": "Neel Desai", "phone": "9820000012",
        "shop": {
            "name": "Rooftop Nine", "category": "food-restaurants", "area": "SG Highway",
            "address": "Terrace, Titanium Square, Thaltej, S.G. Highway, Ahmedabad 380059",
            "lat": 23.0500, "lng": 72.5050, "hours": "6:00 PM - 12:30 AM",
            "instagram": "rooftopnine.demo",
            "description": "Rooftop dining with live music on weekends.",
        },
        "offers": [
            offer(T.FOOD_EXPERIENCE, {"package": "Candlelight dinner setup"}, "Free candlelight dinner setup", -2, 15,
                  "On anniversary table bookings for 2. Book a day ahead."),
            offer(T.CUSTOM, {}, "Bring 5 friends, your entry is free", -1, 9,
                  "Saturday live music nights. Show your group at the entrance.", badge="Bring 5, go free"),
            offer(T.SPECIAL_PRICE, {"item": "Main course", "price": 390}, "Any main course ₹390", -3, 18),
        ],
        "reels": [("Live music Saturdays on the rooftop", 4120, 610, 1)],
    },
    {
        "key": "merchant13", "name": "Pooja Shah", "phone": "9820000013",
        "shop": {
            "name": "Shopping Square Maninagar", "category": "fashion-footwear", "area": "Maninagar",
            "address": "Opp. Railway Station, Maninagar, Ahmedabad 380008",
            "lat": 22.9990, "lng": 72.6060, "hours": "9:30 AM - 10:00 PM",
            "instagram": "shoppingsquare.demo",
            "description": "Family clothing store: men, women and kids under one roof.",
        },
        "offers": [
            offer(T.VOUCHER, {"mode": "spend_get", "spend": 2000, "voucher": 500},
                  "Spend ₹2,000, get a ₹500 voucher", -3, 11, "Voucher valid on your next bill above ₹1,000."),
            offer(T.LUCKY_DRAW, {"prize": "Silk saree"}, "Weekly lucky draw", -2, 25),
            offer(T.FLAT, {"amount": 100, "min_bill": 999}, "₹100 off on ₹999+", -50, -30),
        ],
        "reels": [("Family shopping haul", 1430, 160, 0)],
    },
]

MERCHANTS += generated_merchants(first_number=len(MERCHANTS) + 1)

# Every fifth generated shop also gets a demo reel, so the feed has reels all over the city (spec 006).
GENERATED_REEL_CAPTIONS = {
    "food-restaurants": "Fresh from our kitchen today",
    "fashion-footwear": "New arrivals on the rack",
    "salon-beauty": "Look of the week",
    "car-bike-service": "Service done right, every time",
    "health-fitness": "Join the morning batch",
}
for _n, _sk in enumerate(MERCHANTS[13:]):
    if _n % 5 == 0 and not _sk["reels"]:
        _sk["reels"] = [(GENERATED_REEL_CAPTIONS[_sk["shop"]["category"]], 300 + 37 * _n, 25 + _n,
                         0 if _sk["offers"] else None)]

DEMO_COMMENTS = [
    "Love this! Is it available in other colours?",
    "Visited yesterday, great service.",
    "What time do you open on Sunday?",
    "Price please?",
    "Going this weekend with friends!",
]
DEMO_REPLY = "Thank you! Do visit us, we're open all week."


def maps_url(lat: float, lng: float) -> str:
    return f"https://www.google.com/maps/search/?api=1&query={quote_plus(f'{lat},{lng}')}"


def upsert_user(db: Session, key: str, name: str, phone: str, area: str | None, role: Role) -> User:
    email = f"{key}@{DOMAIN}"
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(email=email)
        db.add(user)
    user.full_name = name
    user.phone = phone
    user.area = area
    user.city = DEFAULT_CITY
    user.role = role
    user.is_active = True
    user.password_hash = hash_password(PASSWORDS[role])
    db.flush()
    return user


def sync_offers(db: Session, shop: Shop, wanted: list[dict[str, Any]], today: date) -> list[Offer]:
    """Make the shop's offers match `wanted` (matched by title); remove demo offers no longer listed."""
    existing = {o.title: o for o in db.scalars(select(Offer).where(Offer.shop_id == shop.id))}
    result: list[Offer] = []
    for spec in wanted:
        row = existing.pop(spec["title"], None) or Offer(shop_id=shop.id, title=spec["title"])
        row.offer_type = spec["type"]
        row.details = validate_details(spec["type"], spec["details"]).model_dump(mode="json", exclude_none=True)
        row.badge_text = spec["badge"]
        row.terms = spec["terms"]
        row.description = spec["description"] or f"Valid at {shop.name}, {shop.area}. Show this offer at the counter."
        row.start_date = today + timedelta(days=spec["start"])
        row.end_date = today + timedelta(days=spec["end"])
        db.add(row)
        result.append(row)
    for stale in existing.values():
        db.delete(stale)  # reels pointing to it get offer_id = NULL (ON DELETE SET NULL)
    db.flush()
    return result


# Search tags for demo items, made once by scripts/generate_demo_tags.py with the tag model (spec 008).
_DEMO_TAGS_FILE = Path(__file__).with_name("demo_tags.json")
DEMO_TAGS: dict[str, dict[str, list[str]]] = (
    json.loads(_DEMO_TAGS_FILE.read_text(encoding="utf-8")) if _DEMO_TAGS_FILE.exists() else {}
)


def sync_catalog(db: Session, shop: Shop, wanted: list[dict[str, Any]]) -> int:
    """Make the shop's catalog match `wanted` (matched by name), in that order."""
    existing = {i.name: i for i in db.scalars(select(CatalogItem).where(CatalogItem.shop_id == shop.id))}
    for position, spec in enumerate(wanted, start=1):
        item = existing.pop(spec["name"], None) or CatalogItem(shop_id=shop.id, name=spec["name"])
        item.price_type = spec["price_type"]
        item.price = spec["price"]
        item.description = spec["description"]
        item.details = spec["details"]
        item.is_visible = True
        item.position = position
        item.tags = DEMO_TAGS.get(spec["name"], {})
        # Free-licence demo photos (spec 011), when scripts/catalog_photos.py has fetched them.
        item.image_url = photo_url_for(spec["name"])
        db.add(item)
    for stale in existing.values():
        db.delete(stale)
    return len(wanted)


def remove_retired_merchants(db: Session) -> None:
    """Delete demo merchant accounts (and their shops) this script no longer defines."""
    keep = {f"{sk['key']}@{DOMAIN}" for sk in MERCHANTS}
    for user in db.scalars(select(User).where(User.email.like(f"merchant%@{DOMAIN}"))):
        if user.email not in keep:
            db.delete(user)
    db.flush()


def seed_views(db: Session, customers: list[User], offers: list[Offer], today: date) -> int:
    """Recreate demo offer views: about two thirds of live offers, 1-4 views per viewer, last 10 days.

    Deterministic (no randomness) so the demo looks the same every time.
    """
    db.execute(delete(OfferView).where(OfferView.user_id.in_([c.id for c in customers])))
    now = datetime.now(UTC)
    live = [o for o in offers if o.is_active_on(today)]
    added = 0
    for i, offer in enumerate(live):
        for j, customer in enumerate(customers):
            if (i + 2 * j) % 3 == 0:  # this customer never opened this offer
                continue
            for k in range(1 + (i * 7 + j * 3) % 4):
                hours_ago = (i * 5 + j * 11 + k * 29) % 240  # within the last 10 days
                db.add(OfferView(offer_id=offer.id, user_id=customer.id,
                                 viewed_at=now - timedelta(hours=hours_ago, minutes=15 * k)))
                added += 1
    return added


def seed_reel_comments(db: Session, customers: list[User], reels: list[Reel]) -> int:
    """Two customer comments and a shop reply on every third demo reel that has no comments yet."""
    added = 0
    for n, reel in enumerate(reels):
        if n % 3 or db.scalar(select(ReelComment.id).where(ReelComment.reel_id == reel.id)):
            continue
        first = ReelComment(reel_id=reel.id, user_id=customers[n % len(customers)].id,
                            body=DEMO_COMMENTS[n % len(DEMO_COMMENTS)])
        second = ReelComment(reel_id=reel.id, user_id=customers[(n + 1) % len(customers)].id,
                             body=DEMO_COMMENTS[(n + 1) % len(DEMO_COMMENTS)])
        db.add_all([first, second])
        db.flush()
        db.add(ReelComment(reel_id=reel.id, user_id=reel.shop.owner_id, parent_id=first.id, body=DEMO_REPLY))
        reel.comments_count = 3
        added += 3
    return added


def seed(db: Session) -> dict[str, int]:
    today = date.today()

    categories: dict[str, Category] = {}
    for order, c in enumerate(CATEGORIES, start=1):
        cat = db.scalar(select(Category).where(Category.slug == c.slug)) or Category(slug=c.slug)
        cat.name, cat.icon, cat.kind, cat.sort_order = c.name, c.icon, c.kind, order
        db.add(cat)
        categories[c.slug] = cat
    db.flush()
    # Old categories from before spec 005: their demo shops are reassigned below.
    db.execute(delete(Category).where(Category.slug.not_in(list(categories))))
    remove_retired_merchants(db)

    for key, name, phone, area in ADMINS:
        upsert_user(db, key, name, phone, area, Role.ADMIN)
    customers = [upsert_user(db, *c, Role.CUSTOMER) for c in CUSTOMERS]
    apply_hand_written(customers)  # gender, date of birth, interests, language, bio (spec 010)

    all_shops: list[Shop] = []
    all_reels: list[Reel] = []
    all_offers: list[Offer] = []
    items = 0
    catalog_rng = random.Random(5)
    for sk in MERCHANTS:
        info = sk["shop"]
        owner = upsert_user(db, sk["key"], sk["name"], sk["phone"], info["area"], Role.MERCHANT)

        shop = db.scalar(select(Shop).where(Shop.owner_id == owner.id)) or Shop(owner_id=owner.id)
        shop.name = info["name"]
        shop.category = categories[info["category"]]
        shop.description = info["description"]
        shop.opening_hours = info["hours"]
        shop.address = info["address"]
        shop.area = info["area"]
        shop.latitude, shop.longitude = info["lat"], info["lng"]
        shop.phone = sk["phone"]
        shop.instagram_handle = info["instagram"]
        shop.google_maps_url = maps_url(info["lat"], info["lng"])
        db.add(shop)
        db.flush()
        all_shops.append(shop)

        offers = sync_offers(db, shop, sk["offers"], today)
        all_offers.extend(offers)
        catalog = sk.get("catalog") or catalog_for(HAND_WRITTEN_POOL[info["name"]], catalog_rng)
        items += sync_catalog(db, shop, catalog)

        for n, (caption, views, likes, offer_idx) in enumerate(sk["reels"], start=1):
            reel = db.scalar(select(Reel).where(Reel.shop_id == shop.id, Reel.caption == caption))
            reel = reel or Reel(shop_id=shop.id, caption=caption)
            # Videos are made locally by scripts/demo_videos.py (main() below runs it after seeding).
            base = f"demo-{sk['key']}-{n}"
            reel.status, reel.video_file, reel.thumbnail_file = "live", f"{base}.mp4", f"{base}.jpg"
            reel.duration_seconds = DEMO_SECONDS
            reel.views, reel.likes = views, likes
            reel.offer_id = offers[offer_idx].id if offer_idx is not None and offer_idx < len(offers) else None
            db.add(reel)
            db.flush()
            if not reel.product_links:
                first_items = db.scalars(
                    select(CatalogItem.id).where(CatalogItem.shop_id == shop.id)
                    .order_by(CatalogItem.position, CatalogItem.id).limit(2)
                ).all()
                reel.product_links = [ReelProduct(item_id=i, position=p) for p, i in enumerate(first_items)]
            all_reels.append(reel)
        db.flush()

    # Customers save a few shops, reels and offers (skip any that already exist).
    wanted: list[Save] = []
    for i, customer in enumerate(customers):
        wanted.append(Save(user_id=customer.id, shop_id=all_shops[i % len(all_shops)].id))
        wanted.append(Save(user_id=customer.id, reel_id=all_reels[(i * 2) % len(all_reels)].id))
        if i % 2 == 0:
            wanted.append(Save(user_id=customer.id, offer_id=all_offers[i % len(all_offers)].id))
    for save in wanted:
        exists = db.scalar(
            select(Save.id).where(
                Save.user_id == save.user_id,
                Save.shop_id.is_(None) if save.shop_id is None else Save.shop_id == save.shop_id,
                Save.reel_id.is_(None) if save.reel_id is None else Save.reel_id == save.reel_id,
                Save.offer_id.is_(None) if save.offer_id is None else Save.offer_id == save.offer_id,
            )
        )
        if not exists:
            db.add(save)

    views = seed_views(db, customers, all_offers, today)
    comments = seed_reel_comments(db, customers, all_reels)

    # More demo customers with profile details, and 90 days of their activity (spec 010).
    areas = sorted({s.area for s in all_shops if s.area})
    generated = generated_customers(db, areas, DOMAIN, PASSWORDS[Role.CUSTOMER], today)
    activity = seed_activity(db, customers, generated, all_shops)
    reviews = seed_reviews(db, [*customers, *generated], all_shops)
    db.commit()
    live_types = {o.offer_type for o in all_offers if o.is_active_on(today)}
    return {
        "categories": len(categories),
        "admins": len(ADMINS),
        "merchants": len(MERCHANTS),
        "customers": len(customers) + len(generated),
        "shops": len(all_shops),
        "offers": len(all_offers),
        "offer types live": len(live_types),
        "reels": len(all_reels),
        "reel comments": comments,
        "catalog items": items,
        "offer views": views + activity["offer_view"],
        "reel views": activity["reel_view"],
        "reel likes": activity["like"],
        "saves": activity["save"],
        "shop reviews": reviews,
    }


def main() -> None:
    with SessionLocal() as db:
        counts = seed(db)

    print("\nSeed complete:", ", ".join(f"{v} {k}" for k, v in counts.items()))

    # Demo reel videos are made on this computer with the bundled ffmpeg (no downloads).
    from scripts.demo_videos import generate

    print("\nMaking demo reel videos (first run takes about a minute)...")
    with SessionLocal() as db:
        made = generate(db)
    print(f"Demo reel videos ready ({made} new).")
    rows = [
        ("Admin", f"admin@{DOMAIN}", PASSWORDS[Role.ADMIN]),
        ("Merchant", f"merchant1..{len(MERCHANTS)}@{DOMAIN}", PASSWORDS[Role.MERCHANT]),
        ("Customer", f"customer1..{len(CUSTOMERS) + GENERATED_COUNT}@{DOMAIN}", PASSWORDS[Role.CUSTOMER]),
    ]
    print("\nDev logins:")
    for role, email, password in rows:
        print(f"  {role:<11} {email:<30} {password}")
    print()


if __name__ == "__main__":
    main()
