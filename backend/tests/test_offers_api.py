"""Offer type API: shopkeeper CRUD and preview, ownership, customer list and filters."""

from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.models import Offer, Reel, Role, Shop
from app.offers.types import OfferType

TODAY = date.today()


def _dates(start: int = -1, end: int = 10) -> dict:
    return {"start_date": str(TODAY + timedelta(days=start)), "end_date": str(TODAY + timedelta(days=end))}


def _body(offer_type: str, details: dict, **extra) -> dict:
    return {"offer_type": offer_type, "details": details, **_dates(), **extra}


@pytest.fixture
def shop_owner(client, make_user, login):
    """Log `client` in as a shopkeeper who owns a shop; returns the shop id."""
    user = make_user(Role.SHOPKEEPER)
    with SessionLocal() as db:
        shop = Shop(owner_id=user.id, name="Test Shop", address="1 Test Road", area="Satellite")
        db.add(shop)
        db.commit()
        shop_id = shop.id
    login(client, user.email)
    return shop_id


@pytest.fixture
def other_shop_offer(make_user):
    """An offer that belongs to a different shopkeeper."""
    other = make_user(Role.SHOPKEEPER, "other.shop@example.com")
    with SessionLocal() as db:
        shop = Shop(owner_id=other.id, name="Other Shop", address="2 Other Road")
        db.add(shop)
        db.flush()
        offer = Offer(
            shop_id=shop.id, offer_type=OfferType.PERCENTAGE, details={"percent": 10}, title="10% off",
            start_date=TODAY, end_date=TODAY + timedelta(days=5),
        )
        db.add(offer)
        db.commit()
        return offer.id


def _customer_client(client, make_user, login) -> TestClient:
    customer_client = TestClient(client.app)
    make_user(Role.CUSTOMER)
    login(customer_client, "customer@example.com")
    return customer_client


# ---------- offer types ----------

def test_offer_types_are_public_and_complete(client):
    types = client.get("/api/offer-types").json()
    assert [t["key"] for t in types] == [t.value for t in OfferType]
    group = next(t for t in types if t["key"] == "group")
    assert any(f.get("show_when") for f in group["fields"])


# ---------- US2: create ----------

CREATE_CASES = [
    ("quantity", {"quantity": 3, "price": 999, "item": "T-shirts"}, "3 FOR ₹999", "Any 3 T-shirts for ₹999"),
    ("buy_x_get_y", {"buy_qty": 2, "get_qty": 1, "item": "kurtas"}, "BUY 2 GET 1 FREE", "Buy 2 kurtas, get 1 free"),
    ("group", {"mode": "package", "group_size": 2, "group_label": "Couple", "price": 999}, "COUPLE ₹999", None),
    ("voucher", {"mode": "spend_get", "spend": 2000, "voucher": 500}, "SPEND ₹2,000 GET ₹500", None),
    ("social", {"action": "Show this reel", "reward": "50% off", "coupon_code": "reel50"}, "CODE REEL50", None),
]


@pytest.mark.parametrize(("offer_type", "details", "headline", "title"), CREATE_CASES)
def test_create_offer_builds_headline_and_title(client, shop_owner, offer_type, details, headline, title):
    res = client.post("/api/shopkeeper/offers", json=_body(offer_type, details))
    assert res.status_code == 201, res.text
    data = res.json()
    assert data["headline"] == headline
    assert data["status"] == "live" and data["is_active"] is True
    assert data["shop_id"] == shop_owner
    if title:
        assert data["title"] == title  # suggested because no title was sent


def test_create_custom_offer_with_only_free_text(client, shop_owner):
    res = client.post(
        "/api/shopkeeper/offers",
        json=_body("custom", {}, title="Bring 5 friends, your entry is free", badge_text="Bring 5, go free",
                   terms="Weekends only"),
    )
    assert res.status_code == 201
    assert res.json()["headline"] == "BRING 5, GO FREE"
    assert res.json()["terms"] == "Weekends only"


def test_badge_text_ignored_for_other_types(client, shop_owner):
    res = client.post("/api/shopkeeper/offers", json=_body("percentage", {"percent": 10}, badge_text="HELLO"))
    assert res.json()["badge_text"] is None and res.json()["headline"] == "10% OFF"


def test_field_errors_point_at_the_field(client, shop_owner):
    res = client.post("/api/shopkeeper/offers", json=_body("buy_x_get_y", {"buy_qty": 2, "get_qty": 0}))
    assert res.status_code == 422
    locs = [tuple(e["loc"]) for e in res.json()["detail"]]
    assert ("body", "details", "get_qty") in locs


def test_dates_are_required_and_ordered(client, shop_owner):
    body = {"offer_type": "percentage", "details": {"percent": 10}}
    res = client.post("/api/shopkeeper/offers", json=body)
    assert {tuple(e["loc"]) for e in res.json()["detail"]} == {("body", "start_date"), ("body", "end_date")}
    res = client.post("/api/shopkeeper/offers", json={**body, **_dates(5, 1)})
    assert ("body", "end_date") in [tuple(e["loc"]) for e in res.json()["detail"]]


def test_unknown_detail_fields_are_refused(client, shop_owner):
    res = client.post("/api/shopkeeper/offers", json=_body("percentage", {"percent": 10, "buy_qty": 1}))
    assert res.status_code == 422


def test_shopkeeper_without_shop_gets_409(client, make_user, login):
    make_user(Role.SHOPKEEPER)
    login(client, "shopkeeper@example.com")
    res = client.post("/api/shopkeeper/offers", json=_body("percentage", {"percent": 10}))
    assert res.status_code == 409


def test_preview_needs_no_dates(client, shop_owner):
    res = client.post("/api/shopkeeper/offers/preview",
                      json={"offer_type": "group", "details": {"mode": "pay_for", "group_size": 3, "pay_for": 2}})
    assert res.status_code == 200
    assert res.json() == {"headline": "3 PAY FOR 2", "summary": "Come as 3, pay for only 2",
                          "title": "Come as 3, pay for only 2"}


def test_customers_cannot_manage_offers(client, make_user, login):
    customer = _customer_client(client, make_user, login)
    assert customer.post("/api/shopkeeper/offers", json=_body("percentage", {"percent": 5})).status_code == 403
    assert customer.get("/api/shopkeeper/offers").status_code == 403


# ---------- US3: list, edit, delete ----------

def test_list_orders_live_then_scheduled_then_ended(client, shop_owner):
    client.post("/api/shopkeeper/offers", json={**_body("percentage", {"percent": 1}), **_dates(-10, -2)})
    client.post("/api/shopkeeper/offers", json={**_body("percentage", {"percent": 2}), **_dates(3, 10)})
    client.post("/api/shopkeeper/offers", json=_body("percentage", {"percent": 3}))
    statuses = [o["status"] for o in client.get("/api/shopkeeper/offers").json()]
    assert statuses == ["live", "scheduled", "ended"]


def test_edit_can_change_type_and_drops_old_details(client, shop_owner):
    offer = client.post("/api/shopkeeper/offers", json=_body("percentage", {"percent": 20})).json()
    res = client.patch(f"/api/shopkeeper/offers/{offer['id']}",
                       json=_body("quantity", {"quantity": 3, "price": 999}, title="Any 3 for 999"))
    assert res.status_code == 200
    assert res.json()["offer_type"] == "quantity"
    assert res.json()["details"] == {"quantity": 3, "price": 999}
    assert res.json()["title"] == "Any 3 for 999"


def test_other_shops_offers_are_404(client, shop_owner, other_shop_offer):
    url = f"/api/shopkeeper/offers/{other_shop_offer}"
    assert client.get(url).status_code == 404
    assert client.patch(url, json=_body("percentage", {"percent": 50})).status_code == 404
    assert client.delete(url).status_code == 404
    assert other_shop_offer not in [o["id"] for o in client.get("/api/shopkeeper/offers").json()]


def test_delete_detaches_reels(client, shop_owner):
    offer = client.post("/api/shopkeeper/offers", json=_body("percentage", {"percent": 20})).json()
    with SessionLocal() as db:
        reel = Reel(shop_id=shop_owner, status="live", video_file="x.mp4", caption="x", offer_id=offer["id"])
        db.add(reel)
        db.commit()
        reel_id = reel.id
    assert client.delete(f"/api/shopkeeper/offers/{offer['id']}").status_code == 204
    with SessionLocal() as db:
        assert db.get(Reel, reel_id).offer_id is None
        assert db.get(Offer, offer["id"]) is None


# ---------- US4: customer list ----------

def test_customer_sees_only_live_offers_with_counts(client, shop_owner, make_user, login):
    client.post("/api/shopkeeper/offers", json=_body("quantity", {"quantity": 3, "price": 999}))
    client.post("/api/shopkeeper/offers", json=_body("group", {"mode": "pay_for", "group_size": 3, "pay_for": 2}))
    client.post("/api/shopkeeper/offers", json={**_body("percentage", {"percent": 5}), **_dates(2, 9)})  # scheduled
    client.post("/api/shopkeeper/offers", json={**_body("percentage", {"percent": 6}), **_dates(-9, -1)})  # ended

    customer = _customer_client(client, make_user, login)
    page = customer.get("/api/customer/offers").json()
    assert page["total"] == 2
    assert {o["offer_type"] for o in page["items"]} == {"quantity", "group"}
    assert set(page["counts"]) == {t.value for t in OfferType}
    assert page["counts"]["percentage"] == 0 and page["counts"]["group"] == 1

    filtered = customer.get("/api/customer/offers", params={"types": "group"}).json()
    assert [o["offer_type"] for o in filtered["items"]] == ["group"]
    assert filtered["counts"]["quantity"] == 1  # counts ignore the filter

    assert customer.get("/api/customer/offers", params={"types": "nope"}).status_code == 422


def test_offer_ending_today_is_still_live(client, shop_owner, make_user, login):
    client.post("/api/shopkeeper/offers", json={**_body("free_delivery", {}), **_dates(-3, 0)})
    customer = _customer_client(client, make_user, login)
    assert customer.get("/api/customer/offers").json()["total"] == 1


def test_shopkeeper_cannot_read_customer_offers(client, shop_owner):
    assert client.get("/api/customer/offers").status_code == 403
