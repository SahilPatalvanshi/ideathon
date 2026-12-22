"""Searching offers, and filters on both searches (spec 013)."""

from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.catalog.search import has_every_word
from app.db import SessionLocal
from app.models import CatalogItem, Offer, Role, Shop, User
from app.offers.types import OfferType
from tests.test_my_shop import SATELLITE, cats  # noqa: F401  (fixture)

TODAY = date.today()
HERE = {**SATELLITE}
FAR_AWAY = {"latitude": SATELLITE["latitude"] + 0.07, "longitude": SATELLITE["longitude"]}  # about 7.8 km north


@pytest.fixture
def customer(make_user, login, client):
    make_user(Role.CUSTOMER, "buyer@example.com")
    login(client, "buyer@example.com")
    return client


@pytest.fixture
def stocked(make_user, cats):  # noqa: F811
    """A near food shop and a far fashion shop, with offers and items."""
    pizza_owner = make_user(Role.MERCHANT, "pizza@example.com").id
    shoe_owner = make_user(Role.MERCHANT, "shoes@example.com").id

    def offer(shop, title, kind, details, start=-1, end=10, **kw):
        return Offer(shop_id=shop.id, title=title, offer_type=kind, details=details,
                     start_date=TODAY + timedelta(days=start), end_date=TODAY + timedelta(days=end), **kw)

    with SessionLocal() as db:
        near = Shop(owner_id=pizza_owner, name="Oven Story", address="1 Road", area="Satellite",
                    category_id=cats["food-restaurants"], **HERE)
        far = Shop(owner_id=shoe_owner, name="StepUp Footwear", address="2 Road", area="Gota",
                   category_id=cats["fashion-footwear"], **FAR_AWAY)
        db.add_all([near, far])
        db.flush()
        db.add_all([
            offer(near, "Buy 1 Get 1 on medium pizzas", OfferType.BUY_X_GET_Y, {"buy_qty": 1, "get_qty": 1}, end=9),
            offer(near, "Meal deal", OfferType.COMBO, {"includes": "Pizza and garlic bread", "price": 449}, end=2),
            offer(near, "Pizza party 20% off", OfferType.PERCENTAGE, {"percent": 20}, end=5),
            offer(near, "Old pizza sale", OfferType.PERCENTAGE, {"percent": 90}, start=-9, end=-1),
            offer(near, "Coming pizza sale", OfferType.PERCENTAGE, {"percent": 80}, start=2, end=9),
            offer(far, "Shoes with a free pizza", OfferType.FREE_GIFT, {"gift": "Pizza slice"}, end=7),
            offer(far, "Season sale", OfferType.FESTIVAL, {"festival": "Diwali", "percent": 30}, end=7),
        ])
        db.add_all([
            CatalogItem(shop_id=near.id, name="Margherita pizza", price=199),
            CatalogItem(shop_id=near.id, name="Paneer pizza", price=349),
            CatalogItem(shop_id=near.id, name="Party pizza", price=None, price_type="on_request"),
            CatalogItem(shop_id=far.id, name="Pizza print socks", price=99),
        ])
        db.commit()


def _offers(client, q="pizza", **params):
    res = client.get("/api/customer/search/offers", params={"q": q, **params})
    assert res.status_code == 200, res.text
    return res.json()


def _titles(client, q="pizza", **params):
    return [o["title"] for o in _offers(client, q, **params)["items"]]


def _items(client, q="pizza", **params):
    res = client.get("/api/customer/search/items", params={"q": q, **params})
    assert res.status_code == 200, res.text
    return [i["name"] for i in res.json()["items"]]


# ---------- offers ----------

def test_only_live_offers_with_the_word_are_found(stocked, customer):
    assert set(_titles(customer)) == {
        "Buy 1 Get 1 on medium pizzas", "Meal deal", "Pizza party 20% off", "Shoes with a free pizza"
    }


@pytest.mark.parametrize(("q", "title"), [
    ("diwali", "Season sale"),  # in the details
    ("diwalli", "Season sale"),  # typo
    ("garlic bread", "Meal deal"),
    ("combo", "Meal deal"),  # kind of offer
    ("stepup", "Season sale"),  # shop name
    ("fashion", "Season sale"),  # category
    ("20% pizza", "Pizza party 20% off"),  # words in another order
    ("  PIZZA   party ", "Pizza party 20% off"),
])
def test_offer_text_that_matches(stocked, customer, q, title):
    assert title in _titles(customer, q)


@pytest.mark.parametrize("q", ["margherita", "buy_qty", "includes", "zzzz", "%%"])
def test_other_text_does_not_match(stocked, customer, q):
    """Not what the shop sells, not the names of the detail fields, not LIKE wildcards."""
    assert _titles(customer, q) == []


def test_offers_of_inactive_shop_are_hidden(stocked, customer):
    with SessionLocal() as db:
        db.query(User).filter(User.email == "pizza@example.com").update({"is_active": False})
        db.commit()
    assert _titles(customer) == ["Shoes with a free pizza"]


def test_offer_kind_filter_and_counts(stocked, customer):
    page = _offers(customer, types="combo,free_gift")
    assert {o["offer_type"] for o in page["items"]} == {"combo", "free_gift"}
    assert page["total"] == 2
    assert page["counts"]["percentage"] == 1 and page["counts"]["combo"] == 1  # not narrowed by the kind


def test_offer_discount_filter(stocked, customer):
    assert set(_titles(customer, minimum_discount=20)) == {"Buy 1 Get 1 on medium pizzas", "Pizza party 20% off"}
    assert _titles(customer, minimum_discount=50) == ["Buy 1 Get 1 on medium pizzas"]


def test_offer_distance_and_category(stocked, customer):
    assert "Shoes with a free pizza" not in _titles(customer, **HERE, radius=5000)
    assert _titles(customer, category="fashion-footwear") == ["Shoes with a free pizza"]
    page = _offers(customer, **HERE)
    assert page["located"] is True
    assert {o["distance_m"] for o in page["items"] if o["shop_name"] == "Oven Story"} == {0}


def test_offer_sorts(stocked, customer):
    assert _titles(customer, sort="ending")[0] == "Meal deal"
    by_discount = _titles(customer, sort="discount")
    assert by_discount[:2] == ["Buy 1 Get 1 on medium pizzas", "Pizza party 20% off"]
    assert _titles(customer, sort="distance", **FAR_AWAY)[0] == "Shoes with a free pizza"


# ---------- products ----------

def test_item_price_filter_and_sort(stocked, customer):
    assert set(_items(customer, min_price=150)) == {"Margherita pizza", "Paneer pizza"}
    assert set(_items(customer, max_price=199)) == {"Margherita pizza", "Pizza print socks"}
    assert _items(customer, sort="price_low") == ["Pizza print socks", "Margherita pizza", "Paneer pizza", "Party pizza"]
    assert _items(customer, sort="price_high") == ["Paneer pizza", "Margherita pizza", "Pizza print socks", "Party pizza"]


def test_item_category_and_distance(stocked, customer):
    assert _items(customer, category="fashion-footwear") == ["Pizza print socks"]
    assert _items(customer, sort="distance", **FAR_AWAY)[0] == "Pizza print socks"
    assert "Pizza print socks" not in _items(customer, radius=5000, **HERE)


# ---------- rules ----------

@pytest.mark.parametrize(("path", "params"), [
    ("offers", {"q": "p"}),
    ("offers", {"q": "  p "}),
    ("offers", {"q": "pizza", "latitude": 23}),
    ("offers", {"q": "pizza", "types": "nope"}),
    ("offers", {"q": "pizza", "sort": "price_low"}),
    ("offers", {"q": "pizza", "minimum_discount": 0}),
    ("items", {"q": "pizza", "min_price": 500, "max_price": 100}),
    ("items", {"q": "pizza", "min_price": -1}),
    ("items", {"q": "pizza", "sort": "ending"}),
])
def test_bad_input_is_refused(customer, path, params):
    assert customer.get(f"/api/customer/search/{path}", params=params).status_code == 422


def test_only_customers_search_offers(make_user, login, client):
    url = "/api/customer/search/offers?q=pizza"
    assert TestClient(client.app).get(url).status_code == 401
    make_user(Role.MERCHANT, "keeper@example.com")
    login(client, "keeper@example.com")
    assert client.get(url).status_code == 403


def test_saving_an_offer_shows_wherever_the_offer_does(customer, stocked):
    offers = customer.get("/api/customer/offers").json()["items"]
    assert offers and all(o["is_saved"] is False for o in offers)
    picked = next(o for o in offers if o["title"] == "Pizza party 20% off")
    path = f"/api/customer/offers/{picked['id']}"

    def flags():
        lists = [
            customer.get("/api/customer/offers").json()["items"],
            customer.get("/api/customer/dashboard").json()["featured_offers"],
            customer.get(f"/api/customer/shops/{picked['shop_id']}/offers").json(),
            customer.get("/api/customer/search/offers", params={"q": "pizza"}).json()["items"],
        ]
        saved = [{o["id"] for o in items if o["is_saved"]} for items in lists]
        return [*saved, {picked["id"]} if customer.get(path).json()["is_saved"] else set()]

    assert customer.post(f"{path}/save").status_code == 201
    assert flags() == [{picked["id"]}] * 5
    assert [o["id"] for o in customer.get("/api/customer/saved").json()["offers"]] == [picked["id"]]

    assert customer.delete(f"{path}/save").json() == {"saved": False}
    assert flags() == [set()] * 5


@pytest.mark.parametrize(("query", "text", "found"), [
    ("women haircut", "Women's haircut", True), ("womens haircuts", "women's haircut", True),
    ("women's haircut", "men's haircut", False), ("haircut for women", "Women’s haircut, wash", True),
    ("हेयरकट", "men's haircut हेयरकट", True), ("kurtii", "cotton kurti", False), ("for", "for women", False),
])
def test_has_every_word(query, text, found):
    assert has_every_word(query, text) is found
