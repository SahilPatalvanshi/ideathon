"""The customer's product page: one item and the shop that sells it (spec 012)."""

from app.db import SessionLocal
from app.models import Role, User
from tests.test_city_map_saved import _shops
from tests.test_my_shop import cats  # noqa: F401  (fixture)


def test_product_page_shows_the_item_and_its_shop(client, make_user, login, cats):  # noqa: F811
    keeper, = _shops(make_user, login, cats, [("Kurti House", 23.03, 72.517)])
    item = keeper.post("/api/shopkeeper/catalog", json={
        "name": "Cotton kurti", "price": 499, "description": "Soft cotton",
        "details": [{"title": "Size", "details": "S, M, L"}],
    }).json()
    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    url = f"/api/customer/items/{item['id']}"

    page = client.get(url).json()
    assert page["name"] == "Cotton kurti" and page["price_label"] == "₹499"
    assert page["details"] == [{"title": "Size", "details": "S, M, L"}]
    assert page["is_saved"] is False
    assert page["shop"]["name"] == "Kurti House" and page["shop"]["distance_m"] is None
    # Contact details belong to the shop page, search tags to the shopkeeper.
    assert "phone" not in page["shop"] and "address" not in page["shop"] and "tags" not in page
    assert client.get(f"/api/customer/shops/{page['shop']['id']}").json()["name"] == "Kurti House"

    client.post(f"{url}/save")
    near = client.get(url, params={"latitude": 23.03, "longitude": 72.518}).json()
    assert near["is_saved"] is True and 50 < near["shop"]["distance_m"] < 150
    assert client.get(url, params={"latitude": 23.03}).status_code == 422


def test_hidden_items_and_inactive_shops_have_no_page(client, make_user, login, cats):  # noqa: F811
    keeper, = _shops(make_user, login, cats, [("Kurti House", 23.03, 72.517)])
    shown = keeper.post("/api/shopkeeper/catalog", json={"name": "Kurti", "price": 499}).json()["id"]
    hidden = keeper.post("/api/shopkeeper/catalog", json={"name": "Old", "price": 9, "is_visible": False}).json()["id"]
    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")

    assert client.get(f"/api/customer/items/{shown}").status_code == 200
    assert client.get(f"/api/customer/items/{hidden}").status_code == 404
    assert client.get("/api/customer/items/999999").status_code == 404
    with SessionLocal() as db:
        db.query(User).filter_by(email="k0@example.com").one().is_active = False
        db.commit()
    assert client.get(f"/api/customer/items/{shown}").status_code == 404


def test_product_page_is_for_customers_only(client, make_user, login):
    assert client.get("/api/customer/items/1").status_code == 401
    make_user(Role.SHOPKEEPER, "k@example.com")
    login(client, "k@example.com")
    assert client.get("/api/customer/items/1").status_code == 403
