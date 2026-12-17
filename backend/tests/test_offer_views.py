"""Offer view insights: recording rule, customer detail, admin and shopkeeper views, privacy."""

from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.models import Offer, OfferView, Role, Shop
from app.offers.types import OfferType
from app.offers.views import REPEAT_WINDOW, record_view

TODAY = date.today()


def _offer(shop_id: int, title: str, start: int = -1, end: int = 5) -> int:
    with SessionLocal() as db:
        offer = Offer(
            shop_id=shop_id, offer_type=OfferType.QUANTITY, details={"quantity": 3, "price": 999},
            title=title, start_date=TODAY + timedelta(days=start), end_date=TODAY + timedelta(days=end),
        )
        db.add(offer)
        db.commit()
        return offer.id


def _shop(owner_id: int, name: str) -> int:
    with SessionLocal() as db:
        shop = Shop(owner_id=owner_id, name=name, address="1 Road", area="CG Road", phone="9800000000",
                    google_maps_url="https://maps.example/x")
        db.add(shop)
        db.commit()
        return shop.id


@pytest.fixture
def world(make_user, login, client):
    """Two shops with one live offer each, a customer, a shopkeeper and an admin, each with a client."""
    owner = make_user(Role.SHOPKEEPER, "owner@example.com")
    other_owner = make_user(Role.SHOPKEEPER, "other.owner@example.com")
    customer = make_user(Role.CUSTOMER, "priya@example.com")
    make_user(Role.ADMIN, "admin@example.com")
    with SessionLocal() as db:
        c = db.get(type(customer), customer.id)
        c.full_name, c.phone, c.area = "Priya Shah", "9811111111", "Satellite"
        db.commit()

    shop = _shop(owner.id, "Kapda Bazaar")
    other_shop = _shop(other_owner.id, "Other Shop")
    clients = {name: TestClient(client.app) for name in ("customer", "owner", "admin")}
    login(clients["customer"], "priya@example.com")
    login(clients["owner"], "owner@example.com")
    login(clients["admin"], "admin@example.com")
    return {
        **clients,
        "customer_id": customer.id,
        "offer": _offer(shop, "Any 3 tees for 999"),
        "other_offer": _offer(other_shop, "Other deal"),
        "ended_offer": _offer(shop, "Old deal", -9, -1),
    }


# ---------- recording rule ----------

def test_repeat_within_window_counts_once(world):
    now = datetime.now(UTC)
    with SessionLocal() as db:
        assert record_view(db, world["offer"], world["customer_id"], now) is True
        assert record_view(db, world["offer"], world["customer_id"], now + timedelta(minutes=3)) is False
        assert record_view(db, world["offer"], world["customer_id"], now + REPEAT_WINDOW + timedelta(seconds=1)) is True
        assert db.query(OfferView).count() == 2


# ---------- US1: customer ----------

def test_customer_opens_live_offer_and_records_view(world):
    c = world["customer"]
    detail = c.get(f"/api/customer/offers/{world['offer']}")
    assert detail.status_code == 200
    assert detail.json()["shop"]["address"] == "1 Road"
    assert detail.json()["shop"]["google_maps_url"] == "https://maps.example/x"
    assert detail.json()["views"] is None  # customers don't get counts

    first = c.post(f"/api/customer/offers/{world['offer']}/views")
    assert first.status_code == 201 and first.json() == {"counted": True}
    again = c.post(f"/api/customer/offers/{world['offer']}/views")
    assert again.status_code == 200 and again.json() == {"counted": False}


def test_ended_offer_cannot_be_opened_or_viewed(world):
    c = world["customer"]
    assert c.get(f"/api/customer/offers/{world['ended_offer']}").status_code == 404
    assert c.post(f"/api/customer/offers/{world['ended_offer']}/views").status_code == 404


def test_only_customers_record_views(world):
    for name in ("owner", "admin"):
        assert world[name].post(f"/api/customer/offers/{world['offer']}/views").status_code == 403
    with SessionLocal() as db:
        assert db.query(OfferView).count() == 0


# ---------- US2: admin ----------

def test_admin_sees_counts_search_sort_and_full_viewer_details(world):
    world["customer"].post(f"/api/customer/offers/{world['offer']}/views")
    with SessionLocal() as db:  # a second, older view outside the window
        db.add(OfferView(offer_id=world["offer"], user_id=world["customer_id"],
                         viewed_at=datetime.now(UTC) - timedelta(days=2)))
        db.commit()

    admin = world["admin"]
    page = admin.get("/api/admin/offers").json()
    assert page["items"][0]["id"] == world["offer"]  # most viewed first
    assert (page["items"][0]["views"], page["items"][0]["viewers"]) == (2, 1)
    assert page["totals"]["views"] == 2 and page["totals"]["viewers"] == 1

    found = admin.get("/api/admin/offers", params={"q": "other shop"}).json()
    assert [o["id"] for o in found["items"]] == [world["other_offer"]]

    viewers = admin.get(f"/api/admin/offers/{world['offer']}/viewers").json()
    [v] = viewers["items"]
    assert v["full_name"] == "Priya Shah" and v["email"] == "priya@example.com" and v["phone"] == "9811111111"
    assert v["views"] == 2 and v["first_viewed"] < v["last_viewed"]

    stats = admin.get("/api/admin/stats").json()
    assert (stats["offer_views"], stats["offer_viewers"]) == (2, 1)


def test_non_admins_cannot_see_admin_offer_insights(world):
    for name in ("customer", "owner"):
        assert world[name].get("/api/admin/offers").status_code == 403
        assert world[name].get(f"/api/admin/offers/{world['offer']}/viewers").status_code == 403


# ---------- US3 + US4: shopkeeper ----------

def test_shopkeeper_sees_counts_and_viewers_without_contact_details(world):
    world["customer"].post(f"/api/customer/offers/{world['offer']}/views")
    owner = world["owner"]

    offers = {o["id"]: o for o in owner.get("/api/shopkeeper/offers").json()}
    assert (offers[world["offer"]]["views"], offers[world["offer"]]["viewers"]) == (1, 1)

    res = owner.get(f"/api/shopkeeper/offers/{world['offer']}/viewers")
    assert res.status_code == 200
    [v] = res.json()["items"]
    assert v == {"full_name": "Priya Shah", "area": "Satellite", "views": 1, "last_viewed": v["last_viewed"]}
    assert "priya@example.com" not in res.text and "9811111111" not in res.text

    dash = owner.get("/api/shopkeeper/dashboard").json()
    assert (dash["totals"]["offer_views"], dash["totals"]["offer_viewers"]) == (1, 1)
    assert "priya@example.com" not in owner.get("/api/shopkeeper/dashboard").text


def test_shopkeeper_cannot_see_other_shops_viewers(world):
    assert world["owner"].get(f"/api/shopkeeper/offers/{world['other_offer']}/viewers").status_code == 404


def test_deleting_an_offer_deletes_its_views(world):
    world["customer"].post(f"/api/customer/offers/{world['offer']}/views")
    assert world["owner"].delete(f"/api/shopkeeper/offers/{world['offer']}").status_code == 204
    with SessionLocal() as db:
        assert db.query(OfferView).count() == 0


# ---------- US5: shop owner sees viewers by name and area ----------

def test_shop_audience_lists_names_and_areas_only(world, make_user, login):
    # A second customer from another area, and one with no area.
    second = TestClient(world["customer"].app)
    make_user(Role.CUSTOMER, "rohan@example.com")
    with SessionLocal() as db:
        from app.models import User
        u = db.query(User).filter_by(email="rohan@example.com").one()
        u.full_name, u.area, u.phone = "Rohan Patel", "Vastrapur", "9822222222"
        db.commit()
    login(second, "rohan@example.com")
    third = TestClient(world["customer"].app)
    make_user(Role.CUSTOMER, "noarea@example.com")
    login(third, "noarea@example.com")

    world["customer"].post(f"/api/customer/offers/{world['offer']}/views")
    second.post(f"/api/customer/offers/{world['offer']}/views")
    third.post(f"/api/customer/offers/{world['offer']}/views")
    second.post(f"/api/customer/offers/{world['other_offer']}/views")  # other shop: must not appear
    with SessionLocal() as db:  # an older extra view from Satellite
        db.add(OfferView(offer_id=world["offer"], user_id=world["customer_id"],
                         viewed_at=datetime.now(UTC) - timedelta(days=1)))
        db.commit()

    res = world["owner"].get("/api/shopkeeper/offer-viewers")
    assert res.status_code == 200
    data = res.json()
    assert (data["views"], data["viewers"]) == (4, 3)
    assert data["by_area"] == [
        {"area": "Satellite", "views": 2, "viewers": 1},
        {"area": "Area not given", "views": 1, "viewers": 1},
        {"area": "Vastrapur", "views": 1, "viewers": 1},
    ]
    assert {r["full_name"] for r in data["recent"]} == {"Priya Shah", "Rohan Patel", "Test Customer"}
    assert all(r["offer_id"] == world["offer"] for r in data["recent"])
    assert set(data["recent"][0]) == {"full_name", "area", "offer_id", "offer_title", "offer_headline", "views", "last_viewed"}
    for secret in ("@example.com", "9811111111", "9822222222"):
        assert secret not in res.text

    per_offer = world["owner"].get(f"/api/shopkeeper/offers/{world['offer']}/viewers").json()
    assert per_offer["by_area"][0] == {"area": "Satellite", "views": 2, "viewers": 1}


def test_shop_audience_is_empty_without_shop_and_refused_for_customers(world, client, make_user, login):
    make_user(Role.SHOPKEEPER, "noshop@example.com")
    login(client, "noshop@example.com")
    assert client.get("/api/shopkeeper/offer-viewers").json() == {"views": 0, "viewers": 0, "by_area": [], "recent": []}
    assert world["customer"].get("/api/shopkeeper/offer-viewers").status_code == 403
