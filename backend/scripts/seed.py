"""Fill the database with dummy data for development.

Run from the backend folder:  uv run python -m scripts.seed

Safe to run again: rows are matched by email / name and updated in place,
offer dates are moved relative to today, and passwords are reset to the
documented dev passwords below. NEVER run this against production.
"""

from datetime import date, timedelta
from urllib.parse import quote_plus

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db import SessionLocal
from app.models import Category, Offer, Reel, Role, Save, Shop, User

DOMAIN = "example.com"  # reserved for examples; .local is rejected by email validation
PASSWORDS = {Role.ADMIN: "Admin@123", Role.SHOPKEEPER: "Shop@123", Role.CUSTOMER: "Customer@123"}

CATEGORIES = [
    ("Shoes", "shoes", "footprints"),
    ("Clothes", "clothes", "shirt"),
    ("Electronics", "electronics", "smartphone"),
    ("Accessories", "accessories", "watch"),
    ("Beauty", "beauty", "sparkles"),
    ("Home & Kitchen", "home-kitchen", "cooking-pot"),
]

ADMINS = [("admin", "Aarav Mehta", "9800000001", "Navrangpura")]

CUSTOMERS = [
    ("customer1", "Priya Shah", "9810000001", "Satellite"),
    ("customer2", "Rohan Patel", "9810000002", "Vastrapur"),
    ("customer3", "Sneha Desai", "9810000003", "Maninagar"),
    ("customer4", "Kabir Joshi", "9810000004", "Bodakdev"),
    ("customer5", "Isha Trivedi", "9810000005", "Navrangpura"),
    ("customer6", "Dev Raval", "9810000006", "Paldi"),
]

# Each shopkeeper owns one shop. Offers use day offsets from today: (title, %, start, end).
SHOPKEEPERS = [
    {
        "key": "shopkeeper1", "name": "Rakesh Agarwal", "phone": "9820000001",
        "shop": {
            "name": "StepUp Footwear", "category": "shoes", "area": "Satellite",
            "address": "12, Shivalik Arcade, Satellite Road, Ahmedabad 380015",
            "lat": 23.0300, "lng": 72.5100, "hours": "10:00 AM - 9:30 PM, closed Tuesday",
            "instagram": "stepup.footwear",
            "description": "Sneakers, formal shoes and kids' footwear from top brands at local prices.",
        },
        "offers": [
            ("Flat 20% off on new sneakers", 20, -3, 4),
            ("Buy 1 get 1 on sports socks", 50, -1, 10),
            ("Diwali shoe sale", 30, -60, -40),
        ],
        "reels": [
            ("New white sneakers just arrived!", 1840, 212, 0),
            ("Running shoes for every budget", 960, 88, None),
            ("Kids' school shoes collection", 520, 41, 2),
        ],
    },
    {
        "key": "shopkeeper2", "name": "Meera Iyer", "phone": "9820000002",
        "shop": {
            "name": "Threads & Co.", "category": "clothes", "area": "Vastrapur",
            "address": "G-4, Lake View Plaza, Vastrapur, Ahmedabad 380054",
            "lat": 23.0395, "lng": 72.5290, "hours": "11:00 AM - 9:00 PM",
            "instagram": "threadsandco.amd",
            "description": "Ethnic and western wear for women and men. Custom tailoring available.",
        },
        "offers": [
            ("Kurtis starting at 499 + 15% off", 15, -2, 12),
            ("Winter jackets 40% off", 40, 0, 7),
            ("Navratri chaniya choli sale", 35, -80, -55),
        ],
        "reels": [
            ("Winter jacket try-on", 2410, 305, 1),
            ("5 ways to style a white kurti", 1330, 190, 0),
        ],
    },
    {
        "key": "shopkeeper3", "name": "Imran Sheikh", "phone": "9820000003",
        "shop": {
            "name": "GadgetHub Electronics", "category": "electronics", "area": "Navrangpura",
            "address": "201, CG Square, C.G. Road, Navrangpura, Ahmedabad 380009",
            "lat": 23.0330, "lng": 72.5600, "hours": "10:30 AM - 10:00 PM",
            "instagram": "gadgethub.cgroad",
            "description": "Phones, earbuds, smartwatches and accessories with on-the-spot setup help.",
        },
        "offers": [
            ("Earbuds at 25% off this week", 25, -1, 6),
            ("Exchange offer on old phones", 10, -5, 25),
        ],
        "reels": [
            ("Unboxing the budget earbuds everyone asks about", 3120, 402, 0),
            ("Smartwatch vs fitness band: which one?", 1150, 97, None),
        ],
    },
    {
        "key": "shopkeeper4", "name": "Nisha Kapoor", "phone": "9820000004",
        "shop": {
            "name": "Glam Corner", "category": "accessories", "area": "Maninagar",
            "address": "8, Kankaria Road, Maninagar, Ahmedabad 380008",
            "lat": 22.9960, "lng": 72.6030, "hours": "10:00 AM - 8:30 PM",
            "instagram": "glamcorner.maninagar",
            "description": "Handbags, watches, sunglasses and handmade jewellery.",
        },
        "offers": [
            ("Handbags flat 30% off", 30, -4, 3),
            ("Summer sunglasses clearance", 45, -90, -70),
        ],
        "reels": [
            ("Party-wear clutches under 999", 870, 120, 0),
            ("Handmade oxidised jewellery", 640, 73, None),
        ],
    },
]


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
    user.role = role
    user.is_active = True
    user.password_hash = hash_password(PASSWORDS[role])
    db.flush()
    return user


def seed(db: Session) -> dict[str, int]:
    today = date.today()

    categories: dict[str, Category] = {}
    for name, slug, icon in CATEGORIES:
        cat = db.scalar(select(Category).where(Category.slug == slug)) or Category(slug=slug)
        cat.name, cat.icon = name, icon
        db.add(cat)
        categories[slug] = cat
    db.flush()

    for key, name, phone, area in ADMINS:
        upsert_user(db, key, name, phone, area, Role.ADMIN)
    customers = [upsert_user(db, *c, Role.CUSTOMER) for c in CUSTOMERS]

    all_shops: list[Shop] = []
    all_reels: list[Reel] = []
    all_offers: list[Offer] = []
    for sk in SHOPKEEPERS:
        info = sk["shop"]
        owner = upsert_user(db, sk["key"], sk["name"], sk["phone"], info["area"], Role.SHOPKEEPER)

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

        offers: list[Offer] = []
        for title, pct, start, end in sk["offers"]:
            offer = db.scalar(select(Offer).where(Offer.shop_id == shop.id, Offer.title == title))
            offer = offer or Offer(shop_id=shop.id, title=title)
            offer.discount_percent = pct
            offer.start_date = today + timedelta(days=start)
            offer.end_date = today + timedelta(days=end)
            offer.description = f"Valid at {shop.name}, {shop.area}. Show this offer at the counter."
            db.add(offer)
            offers.append(offer)
        db.flush()
        all_offers.extend(offers)

        for n, (caption, views, likes, offer_idx) in enumerate(sk["reels"], start=1):
            reel = db.scalar(select(Reel).where(Reel.shop_id == shop.id, Reel.caption == caption))
            reel = reel or Reel(shop_id=shop.id, caption=caption)
            reel.video_url = f"/media/reels/{info['category']}-{n}.mp4"  # placeholder until uploads exist
            reel.views, reel.likes = views, likes
            reel.offer_id = offers[offer_idx].id if offer_idx is not None else None
            db.add(reel)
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

    db.commit()
    return {
        "categories": len(categories),
        "admins": len(ADMINS),
        "shopkeepers": len(SHOPKEEPERS),
        "customers": len(customers),
        "shops": len(all_shops),
        "offers": len(all_offers),
        "reels": len(all_reels),
    }


def main() -> None:
    with SessionLocal() as db:
        counts = seed(db)

    print("\nSeed complete:", ", ".join(f"{v} {k}" for k, v in counts.items()))
    rows = [
        ("Admin", f"admin@{DOMAIN}", PASSWORDS[Role.ADMIN]),
        ("Shopkeeper", f"shopkeeper1..{len(SHOPKEEPERS)}@{DOMAIN}", PASSWORDS[Role.SHOPKEEPER]),
        ("Customer", f"customer1..{len(CUSTOMERS)}@{DOMAIN}", PASSWORDS[Role.CUSTOMER]),
    ]
    print("\nDev logins:")
    for role, email, password in rows:
        print(f"  {role:<11} {email:<30} {password}")
    print()


if __name__ == "__main__":
    main()
