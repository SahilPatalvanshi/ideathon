"""City at signup and the public landing-page numbers (spec 015)."""

from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.models import Offer, Role, Shop, User
from app.offers.types import OfferType
from tests.test_my_shop import _shop_body, cats  # noqa: F401  (fixture)


def _client() -> TestClient:
    from app.main import app
    return TestClient(app)


def _signup(client, **kw):
    body = {"email": "asha@example.com", "password": "Test@1234", "full_name": "Asha Patel",
            "role": "customer", "city": "Vadodara", **kw}
    return client.post("/api/auth/register", json=body)


# ---------- city ----------

def test_signup_saves_city_and_optional_area(client):
    res = _signup(client)
    assert res.status_code == 201, res.text
    assert res.json()["city"] == "Vadodara"
    assert res.json()["area"] is None


def test_signup_city_is_normalised(client):
    assert _signup(client, city="  surat ").json()["city"] == "Surat"


def test_signup_without_city_is_rejected(client):
    body = {"email": "x@example.com", "password": "Test@1234", "full_name": "No City", "role": "customer"}
    res = client.post("/api/auth/register", json=body)
    assert res.status_code == 422
    assert any(e["loc"][-1] == "city" for e in res.json()["detail"])


def test_signup_unknown_city_is_rejected(client):
    res = _signup(client, city="Atlantis")
    assert res.status_code == 422
    assert "Choose a city from the list" in res.text


def test_profile_changes_city_and_ignores_null(client, make_user, login):
    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    assert client.patch("/api/auth/me", json={"city": "Rajkot", "area": "Kalavad Road"}).json()["city"] == "Rajkot"
    res = client.patch("/api/auth/me", json={"city": None})
    assert res.status_code == 200 and res.json()["city"] == "Rajkot"
    assert client.patch("/api/auth/me", json={"city": "Nowhere"}).status_code == 422


# ---------- public stats ----------

def test_stats_need_no_login_and_count_only_active_shops(client, make_user, login, cats):  # noqa: F811
    assert client.get("/api/public/stats").json() == {"shops": 0, "items": 0, "live_offers": 0, "areas": 0}

    for n, area in ((1, "Bopal"), (2, "bopal "), (3, "Satellite")):
        keeper = _client()
        make_user(Role.SHOPKEEPER, f"k{n}@example.com")
        login(keeper, f"k{n}@example.com")
        assert keeper.post("/api/shopkeeper/shop", json=_shop_body(cats, name=f"Shop {n}", area=area)).status_code == 201
        keeper.post("/api/shopkeeper/catalog", json={"name": "Visible", "price": 10})
        keeper.post("/api/shopkeeper/catalog", json={"name": "Hidden", "price": 10, "is_visible": False})

    today = date.today()
    with SessionLocal() as db:
        shops = db.query(Shop).order_by(Shop.id).all()
        for shop, (start, end) in zip(shops, ((-1, 3), (-10, -2), (2, 5)), strict=True):
            db.add(Offer(shop_id=shop.id, title="Deal", offer_type=OfferType.CUSTOM, badge_text="DEAL",
                         details={}, start_date=today + timedelta(days=start), end_date=today + timedelta(days=end)))
        # The third shop's owner is deactivated: nothing of theirs counts.
        db.get(User, shops[2].owner_id).is_active = False
        db.commit()

    assert client.get("/api/public/stats").json() == {"shops": 2, "items": 2, "live_offers": 1, "areas": 1}


# ---------- one catalog item (edit page) ----------

def test_get_one_catalog_item_only_for_its_owner(make_user, login, cats):  # noqa: F811
    owner, other = _client(), _client()
    for c, email in ((owner, "own@example.com"), (other, "oth@example.com")):
        make_user(Role.SHOPKEEPER, email)
        login(c, email)
        assert c.post("/api/shopkeeper/shop", json=_shop_body(cats, name=email)).status_code == 201
    item = owner.post("/api/shopkeeper/catalog", json={"name": "Kurti", "price": 499}).json()
    assert owner.get(f"/api/shopkeeper/catalog/{item['id']}").json()["name"] == "Kurti"
    assert other.get(f"/api/shopkeeper/catalog/{item['id']}").status_code == 404
