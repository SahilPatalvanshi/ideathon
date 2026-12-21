"""In-the-city map mode, saved products and the Saved lists (spec 011)."""

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.models import Role, Shop, User
from tests.test_my_shop import _shop_body, cats  # noqa: F401  (fixture)


def _client() -> TestClient:
    from app.main import app
    return TestClient(app)


def _shops(make_user, login, cats, spots):  # noqa: F811
    """One shop per (name, lat, lng); returns the shopkeeper clients."""
    keepers = []
    for n, (name, lat, lng) in enumerate(spots):
        c = _client()
        make_user(Role.SHOPKEEPER, f"k{n}@example.com")
        login(c, f"k{n}@example.com")
        assert c.post("/api/shopkeeper/shop", json=_shop_body(cats, name=name, latitude=lat, longitude=lng)).status_code == 201
        keepers.append(c)
    return keepers


def test_in_the_city_returns_every_city_shop_and_its_bounds(client, make_user, login, cats):  # noqa: F811
    # Satellite and Naroda are ~15 km apart, both in Ahmedabad.
    _shops(make_user, login, cats, [("Near", 23.0300, 72.5170), ("Far", 23.0700, 72.6600)])
    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    here = {"latitude": 23.0300, "longitude": 72.5180}

    nearby = client.get("/api/customer/shops/nearby", params={**here, "radius": 3000}).json()
    assert [s["name"] for s in nearby["items"]] == ["Near"] and nearby["city"] is None

    city = client.get("/api/customer/shops/nearby", params={**here, "radius": 3000, "city": "ahmedabad"}).json()
    assert [s["name"] for s in city["items"]] == ["Near", "Far"]  # nearest first, no radius limit
    assert city["city"] == "Ahmedabad" and city["radius"] is None
    assert city["bounds"]["min_lat"] < 23.03 < city["bounds"]["max_lat"]

    assert client.get("/api/customer/shops/nearby", params={"city": "Surat"}).json()["total"] == 0
    assert client.get("/api/customer/shops/nearby", params={"city": "Atlantis"}).status_code == 422


def test_save_items_and_list_everything_saved(client, make_user, login, cats):  # noqa: F811
    keeper, = _shops(make_user, login, cats, [("Kurti House", 23.03, 72.517)])
    shown = keeper.post("/api/shopkeeper/catalog", json={"name": "Cotton kurti", "price": 499}).json()
    hidden = keeper.post("/api/shopkeeper/catalog", json={"name": "Old stock", "price": 99, "is_visible": False}).json()

    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    assert client.post(f"/api/customer/items/{shown['id']}/save").status_code == 201
    assert client.post(f"/api/customer/items/{shown['id']}/save").status_code == 200  # already saved
    assert client.post(f"/api/customer/items/{hidden['id']}/save").status_code == 404
    with SessionLocal() as db:
        shop_id = db.query(Shop).one().id
    assert client.post(f"/api/customer/shops/{shop_id}/save").status_code == 201

    catalog = client.get(f"/api/customer/shops/{shop_id}/catalog").json()["items"]
    assert catalog[0]["is_saved"] is True
    hits = client.get("/api/customer/search/items", params={"q": "kurti"}).json()["items"]
    assert hits[0]["is_saved"] is True

    saved = client.get("/api/customer/saved").json()
    assert [i["name"] for i in saved["items"]] == ["Cotton kurti"]
    assert saved["items"][0]["shop"]["directions_url"]
    assert [s["name"] for s in saved["shops"]] == ["Kurti House"]
    assert saved["reels"] == [] and saved["offers"] == []

    # Hiding the item or deactivating the shop takes it off the list.
    keeper.patch(f"/api/shopkeeper/catalog/{shown['id']}", json={"is_visible": False})
    assert client.get("/api/customer/saved").json()["items"] == []
    with SessionLocal() as db:
        db.query(User).filter_by(email="k0@example.com").one().is_active = False
        db.commit()
    assert client.get("/api/customer/saved").json()["shops"] == []

    assert client.delete(f"/api/customer/items/{shown['id']}/save").json() == {"saved": False}


def test_saved_is_for_customers_only(client, make_user, login):
    make_user(Role.SHOPKEEPER, "k@example.com")
    login(client, "k@example.com")
    assert client.get("/api/customer/saved").status_code == 403
    assert client.post("/api/customer/items/1/save").status_code == 403


def test_items_can_keep_a_demo_photo_path(make_user, login, cats):  # noqa: F811
    keeper, = _shops(make_user, login, cats, [("Thali Ghar", 23.03, 72.517)])
    item = keeper.post("/api/shopkeeper/catalog", json={"name": "Thali", "price": 199, "image_url": "/catalog/thali.jpg"})
    assert item.status_code == 201 and item.json()["image_url"] == "/catalog/thali.jpg"
    bad = keeper.patch(f"/api/shopkeeper/catalog/{item.json()['id']}", json={"image_url": "/catalog/../secret.jpg"})
    assert bad.status_code == 422
