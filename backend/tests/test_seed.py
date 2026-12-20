"""The demo seed covers every offer type with a live offer and can be run twice."""

from datetime import date

from sqlalchemy import func, select

from app.db import SessionLocal
from app.models import Offer, OfferView, Reel, Save, Shop, User
from app.offers.types import OfferType
from scripts.seed import SHOPKEEPERS, seed


def _counts(db) -> dict[str, int]:
    return {m.__name__: db.scalar(select(func.count()).select_from(m)) for m in (User, Shop, Offer, Reel, Save, OfferView)}


def test_seed_has_a_live_offer_of_every_type_and_is_repeatable():
    with SessionLocal() as db:
        seed(db)
        today = date.today()
        live = db.scalars(select(Offer).where(Offer.start_date <= today, Offer.end_date >= today)).all()
        assert {o.offer_type for o in live} == set(OfferType)
        first = _counts(db)
        viewed_offers = db.scalar(select(func.count(func.distinct(OfferView.offer_id))))
        assert viewed_offers >= 10  # spec SC-004

    with SessionLocal() as db:
        seed(db)
        assert _counts(db) == first


def test_demo_handles_are_marked_demo():
    assert all(sk["shop"]["instagram"].endswith(".demo") for sk in SHOPKEEPERS)


def test_seed_covers_ahmedabad_with_catalogs():
    """Spec 005 US4: about 80 shops, at least 12 per category, 4-8 priced items each, all in Ahmedabad."""
    from app.catalog.service_area import in_service_area
    from app.models import CatalogItem, Category

    with SessionLocal() as db:
        seed(db)
        shops = db.scalars(select(Shop)).all()
        assert 75 <= len(shops) <= 90
        per_category = dict(
            db.execute(select(Category.slug, func.count(Shop.id)).join(Shop).group_by(Category.slug)).all()
        )
        assert len(per_category) == 5
        assert min(per_category.values()) >= 12
        assert len({s.area for s in shops}) >= 40
        for shop in shops:
            assert shop.category_id is not None
            assert in_service_area(shop.latitude, shop.longitude), shop.name
            items = db.scalars(select(CatalogItem).where(CatalogItem.shop_id == shop.id)).all()
            assert 4 <= len(items) <= 8, shop.name
            assert all(i.price is not None or i.price_type == "on_request" for i in items)
            assert db.scalar(select(func.count(Offer.id)).where(Offer.shop_id == shop.id)) >= 1, shop.name
        first = db.scalar(select(func.count(CatalogItem.id)))

    with SessionLocal() as db:
        seed(db)
        assert db.scalar(select(func.count(CatalogItem.id))) == first


def test_generated_names_are_unique():
    names = [sk["shop"]["name"] for sk in SHOPKEEPERS]
    assert len(names) == len(set(names))
    handles = [sk["shop"]["instagram"] for sk in SHOPKEEPERS]
    assert len(handles) == len(set(handles))


def test_seed_removes_demo_shopkeepers_it_no_longer_defines(make_user):
    """FR-023: a demo shopkeeper beyond the defined list is removed with their shop."""
    from app.models import Category, Role

    retired = make_user(Role.SHOPKEEPER, "shopkeeper999@example.com")
    with SessionLocal() as db:
        cat = Category(name="Old", slug="old-cat", icon="store")
        db.add(cat)
        db.add(Shop(owner_id=retired.id, name="Old shop", address="Somewhere", category=cat))
        db.commit()
        seed(db)
        assert db.scalar(select(User).where(User.email == "shopkeeper999@example.com")) is None
        assert db.scalar(select(Shop).where(Shop.name == "Old shop")) is None
        assert db.scalar(select(Category).where(Category.slug == "old-cat")) is None


def test_seed_has_live_demo_reels_across_shops():
    """Spec 012 US6: at least 20 live demo reels across at least 10 shops, with products and comments."""
    from app.models import ReelComment, ReelProduct

    with SessionLocal() as db:
        seed(db)
        reels = db.scalars(select(Reel)).all()
        assert len(reels) >= 20
        assert len({r.shop_id for r in reels}) >= 10
        assert all(r.status == "live" and r.video_file.startswith("demo-") for r in reels)
        assert db.scalar(select(func.count()).select_from(ReelProduct)) >= 20
        comments = db.scalar(select(func.count()).select_from(ReelComment))
        assert comments > 0

    with SessionLocal() as db:
        seed(db)
        assert db.scalar(select(func.count()).select_from(ReelComment)) == comments
