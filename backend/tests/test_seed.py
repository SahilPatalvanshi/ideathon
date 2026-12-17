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
