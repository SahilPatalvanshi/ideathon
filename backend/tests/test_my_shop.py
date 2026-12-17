"""Shopkeeper shop setup and catalog, customer catalog view, categories (spec 005)."""

import pytest
from fastapi.testclient import TestClient

from app.catalog.categories import CATEGORIES
from app.db import SessionLocal
from app.models import Category, Role
from app.offers.types import validate_details

SATELLITE = {"latitude": 23.0300, "longitude": 72.5100}
VADODARA = {"latitude": 22.3072, "longitude": 73.1812}


@pytest.fixture
def cats():
    with SessionLocal() as db:
        rows = [Category(name=c.name, slug=c.slug, icon=c.icon, kind=c.kind, sort_order=i)
                for i, c in enumerate(CATEGORIES)]
        db.add_all(rows)
        db.commit()
        return {c.slug: c.id for c in rows}


@pytest.fixture
def keeper(make_user, login, client):
    make_user(Role.SHOPKEEPER, "keeper@example.com")
    login(client, "keeper@example.com")
    return client


def _shop_body(cats, **kw):
    body = {"name": "Bopal Bike Care", "category_id": cats["car-bike-service"], "area": "Bopal",
            "address": "4, Ghuma Road, Bopal, Ahmedabad", **SATELLITE}
    body.update(kw)
    return body


def _other_client() -> TestClient:
    from app.main import app
    return TestClient(app)


# ---------- categories ----------

def test_category_offer_ideas_are_valid_offers():
    for category in CATEGORIES:
        assert 3 <= len(category.examples) <= 5
        assert category.row_suggestions
        for idea in category.offer_ideas:
            validate_details(idea.offer_type, idea.details)


def test_categories_api_lists_five_with_details(client, cats):
    data = client.get("/api/categories").json()
    assert [c["slug"] for c in data] == [c.slug for c in CATEGORIES]
    salon = next(c for c in data if c["slug"] == "salon-beauty")
    assert salon["kind"] == "service"
    assert "Bridal makeup" in salon["examples"]
    assert any(i["title"] == "Bridal package" for i in salon["offer_ideas"])
    assert "Duration" in salon["row_suggestions"]


# ---------- shop setup ----------

def test_no_shop_yet_is_404(keeper):
    assert keeper.get("/api/shopkeeper/shop").status_code == 404
    assert keeper.get("/api/shopkeeper/catalog").status_code == 404


def test_create_and_edit_shop(keeper, cats):
    res = keeper.post("/api/shopkeeper/shop", json=_shop_body(cats, phone="98765 43210", instagram_handle="@bike.care"))
    assert res.status_code == 201, res.text
    shop = res.json()
    assert shop["category"]["slug"] == "car-bike-service"
    assert shop["category"]["kind"] == "service"
    assert shop["phone"] == "9876543210"
    assert shop["instagram_handle"] == "bike.care"

    res = keeper.patch("/api/shopkeeper/shop", json={"opening_hours": "9 AM - 8 PM", "category_id": cats["health-fitness"]})
    assert res.status_code == 200
    assert res.json()["opening_hours"] == "9 AM - 8 PM"
    assert res.json()["category"]["slug"] == "health-fitness"
    assert keeper.get("/api/shopkeeper/shop").json()["name"] == "Bopal Bike Care"


def test_second_shop_is_refused(keeper, cats):
    assert keeper.post("/api/shopkeeper/shop", json=_shop_body(cats)).status_code == 201
    assert keeper.post("/api/shopkeeper/shop", json=_shop_body(cats, name="Another")).status_code == 409


def test_outside_ahmedabad_is_refused(keeper, cats):
    res = keeper.post("/api/shopkeeper/shop", json=_shop_body(cats, **VADODARA))
    assert res.status_code == 422
    assert "Ahmedabad" in res.text
    keeper.post("/api/shopkeeper/shop", json=_shop_body(cats))
    assert keeper.patch("/api/shopkeeper/shop", json=VADODARA).status_code == 422


@pytest.mark.parametrize("bad", [
    {"phone": "12345"},
    {"instagram_handle": "bad handle!"},
    {"category_id": 9999},
    {"name": "X"},
    {"logo_url": "javascript:alert(1)"},
])
def test_shop_validation(keeper, cats, bad):
    assert keeper.post("/api/shopkeeper/shop", json=_shop_body(cats, **bad)).status_code == 422


def test_patch_needs_both_coordinates(keeper, cats):
    keeper.post("/api/shopkeeper/shop", json=_shop_body(cats))
    assert keeper.patch("/api/shopkeeper/shop", json={"latitude": 23.01}).status_code == 422


@pytest.mark.parametrize("role", [Role.CUSTOMER, Role.ADMIN])
def test_only_shopkeepers_manage_shops(make_user, login, client, cats, role):
    make_user(role, f"{role.value}@example.com")
    login(client, f"{role.value}@example.com")
    assert client.post("/api/shopkeeper/shop", json=_shop_body(cats)).status_code == 403
    assert client.get("/api/shopkeeper/catalog").status_code == 403


# ---------- catalog ----------

SHOES = {
    "name": "Running shoes", "price": 1999,
    "details": [{"title": "Size", "details": "7, 8, 9"}, {"title": "Colour", "details": "Black"}],
}


@pytest.fixture
def shop_keeper(keeper, cats):
    keeper.post("/api/shopkeeper/shop", json=_shop_body(cats, category_id=cats["fashion-footwear"]))
    return keeper


def test_catalog_crud_keeps_row_order(shop_keeper):
    res = shop_keeper.post("/api/shopkeeper/catalog", json=SHOES)
    assert res.status_code == 201, res.text
    item = res.json()
    assert item["price_label"] == "₹1,999"
    assert [r["title"] for r in item["details"]] == ["Size", "Colour"]

    rows = [{"title": "Colour", "details": "Black, Tan"}, {"title": "Size", "details": "6-10"}]
    res = shop_keeper.patch(f"/api/shopkeeper/catalog/{item['id']}", json={"details": rows, "price_type": "from"})
    assert res.status_code == 200
    assert res.json()["details"] == rows
    assert res.json()["price_label"] == "From ₹1,999"

    second = shop_keeper.post("/api/shopkeeper/catalog", json={"name": "Socks", "price": 0}).json()
    assert second["price_label"] == "Free"
    assert [i["name"] for i in shop_keeper.get("/api/shopkeeper/catalog").json()] == ["Running shoes", "Socks"]

    assert shop_keeper.delete(f"/api/shopkeeper/catalog/{item['id']}").status_code == 204
    assert [i["name"] for i in shop_keeper.get("/api/shopkeeper/catalog").json()] == ["Socks"]


def test_price_on_request_needs_no_price(shop_keeper):
    res = shop_keeper.post("/api/shopkeeper/catalog", json={"name": "Bridal lehenga", "price_type": "on_request",
                                                           "price": 5000})
    assert res.status_code == 201
    assert res.json()["price"] is None
    assert res.json()["price_label"] == "Price on request"
    item_id = res.json()["id"]
    # Switching back to a fixed price needs a price.
    assert shop_keeper.patch(f"/api/shopkeeper/catalog/{item_id}", json={"price_type": "fixed"}).status_code == 422


@pytest.mark.parametrize("bad", [
    {"name": "Shoes"},                                                  # no price
    {"name": "Shoes", "price": -1},
    {"name": "Shoes", "price": 10, "details": [{"title": "Size", "details": ""}]},
    {"name": "Shoes", "price": 10, "details": [{"title": "", "details": "7, 8"}]},
    {"name": "Shoes", "price": 10, "details": [{"title": "x" * 41, "details": "7"}]},
    {"name": "Shoes", "price": 10, "details": [{"title": "Row", "details": "d"}] * 21},
])
def test_catalog_validation(shop_keeper, bad):
    assert shop_keeper.post("/api/shopkeeper/catalog", json=bad).status_code == 422


def test_half_filled_row_error_points_at_the_row(shop_keeper):
    rows = [{"title": "Size", "details": "7"}, {"title": "", "details": "Black"}]
    res = shop_keeper.post("/api/shopkeeper/catalog", json={"name": "Shoes", "price": 10, "details": rows})
    assert res.status_code == 422
    assert res.json()["detail"][0]["loc"][:3] == ["body", "details", 1]


def test_other_shopkeepers_items_are_hidden(shop_keeper, make_user, login, cats):
    item_id = shop_keeper.post("/api/shopkeeper/catalog", json=SHOES).json()["id"]
    make_user(Role.SHOPKEEPER, "rival@example.com")
    rival = _other_client()
    login(rival, "rival@example.com")
    rival.post("/api/shopkeeper/shop", json=_shop_body(cats, name="Rival"))
    assert rival.patch(f"/api/shopkeeper/catalog/{item_id}", json={"name": "Mine"}).status_code == 404
    assert rival.delete(f"/api/shopkeeper/catalog/{item_id}").status_code == 404
    assert rival.get("/api/shopkeeper/catalog").json() == []


# ---------- customer view ----------

def test_customer_sees_only_visible_items(shop_keeper, make_user, login):
    shop_id = shop_keeper.get("/api/shopkeeper/shop").json()["id"]
    shop_keeper.post("/api/shopkeeper/catalog", json=SHOES)
    shop_keeper.post("/api/shopkeeper/catalog", json={"name": "Old stock", "price": 99, "is_visible": False})

    make_user(Role.CUSTOMER, "priya@example.com")
    customer = _other_client()
    login(customer, "priya@example.com")
    data = customer.get(f"/api/customer/shops/{shop_id}/catalog").json()
    assert data["kind"] == "product"
    assert [i["name"] for i in data["items"]] == ["Running shoes"]
    assert data["items"][0]["details"][0] == {"title": "Size", "details": "7, 8, 9"}
    assert customer.get(f"/api/customer/shops/{shop_id}").json()["item_count"] == 1
    assert customer.get("/api/customer/shops/9999/catalog").status_code == 404
    # Shopkeepers can't use the customer route.
    assert shop_keeper.get(f"/api/customer/shops/{shop_id}/catalog").status_code == 403
