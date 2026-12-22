"""Nearby shops map and shop profile (spec 004): distance, filters, live offers, reels, save, roles."""

from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.geo import bounding_box, haversine_m
from app.models import CatalogItem, Category, Offer, Reel, Role, Shop
from app.offers.types import OfferType as T
from app.offers.types import discount_percent

TODAY = date.today()
HERE = {"latitude": 23.0300, "longitude": 72.5100}


def _offer(db, shop: Shop, offer_type: T, details: dict, title: str, start: int = -1, end: int = 5) -> Offer:
    offer = Offer(shop=shop, offer_type=offer_type, details=details, title=title,
                  start_date=TODAY + timedelta(days=start), end_date=TODAY + timedelta(days=end))
    db.add(offer)
    return offer


@pytest.fixture
def world(make_user, login, client):
    """Shops placed at known distances from HERE (Satellite, Ahmedabad)."""
    owners = {k: make_user(Role.SHOPKEEPER, f"{k}@example.com") for k in ("a", "b", "c", "d", "e")}
    inactive = make_user(Role.SHOPKEEPER, "gone@example.com", is_active=False)
    make_user(Role.CUSTOMER, "priya@example.com")
    make_user(Role.SHOPKEEPER, "keeper@example.com")

    with SessionLocal() as db:
        shoes = Category(name="Shoes", slug="shoes", icon="footprints")
        clothes = Category(name="Clothes", slug="clothes", icon="shirt")
        db.add_all([shoes, clothes])

        def shop(owner, name, cat, lat, lng, **kw):
            s = Shop(owner_id=owner.id, name=name, category=cat, address=f"{name} road", area="Satellite",
                     latitude=lat, longitude=lng, **kw)
            db.add(s)
            return s

        a = shop(owners["a"], "Near Shoes", shoes, 23.0330, 72.5100)          # ~334 m
        b = shop(owners["b"], "Mid Clothes", clothes, 23.0500, 72.5100,       # ~2.2 km
                 google_maps_url="https://maps.example/mid")
        c = shop(owners["c"], "Far Shoes", shoes, 23.0300, 72.5600)           # ~5.1 km
        d = shop(owners["d"], "Plain Shoes", shoes, 23.0310, 72.5100)         # ~111 m, no offers
        e = shop(owners["e"], "No Coords", clothes, None, None)
        f = shop(inactive, "Closed Shop", shoes, 23.0300, 72.5100)

        a_live = _offer(db, a, T.PERCENTAGE, {"percent": 20}, "20 off")
        _offer(db, a, T.FREE_GIFT, {"gift": "Socks"}, "Free socks")
        a_ended = _offer(db, a, T.PERCENTAGE, {"percent": 70}, "Old 70", -10, -1)
        _offer(db, a, T.PERCENTAGE, {"percent": 60}, "Future 60", 2, 9)
        _offer(db, b, T.UP_TO, {"max_percent": 50}, "Up to 50")
        _offer(db, c, T.FREE_GIFT, {"gift": "Bag"}, "Free bag")
        _offer(db, f, T.PERCENTAGE, {"percent": 90}, "Hidden 90")
        db.flush()
        db.add_all([
            Reel(shop_id=a.id, offer_id=a_live.id, status="live", video_file="v1.mp4", caption="live reel"),
            Reel(shop_id=a.id, offer_id=a_ended.id, status="live", video_file="v2.mp4", caption="ended reel"),
            Reel(shop_id=a.id, status="live", video_file="v3.mp4", caption="plain reel"),
        ])
        db.commit()
        ids = {k: s.id for k, s in zip("abcdef", (a, b, c, d, e, f))}

    login(client, "priya@example.com")
    return {"client": client, **ids}


def _names(res) -> list[str]:
    assert res.status_code == 200, res.text
    return [s["name"] for s in res.json()["items"]]


def test_haversine_matches_known_distances():
    assert haversine_m(0, 0, 0, 1) == pytest.approx(111_195, rel=1e-3)  # one degree on the equator
    assert haversine_m(23.03, 72.51, 23.03, 72.51) == 0
    lat_min, lat_max, lng_min, lng_max = bounding_box(23.03, 72.51, 5000)
    assert lat_min < 23.03 < lat_max and lng_min < 72.51 < lng_max
    # A point exactly 5 km east is inside the box.
    assert haversine_m(23.03, 72.51, 23.03, lng_max) >= 5000


@pytest.mark.parametrize(
    ("offer_type", "details", "expected"),
    [
        (T.PERCENTAGE, {"percent": 20}, 20),
        (T.UP_TO, {"max_percent": 70, "min_percent": 10}, 70),
        (T.FESTIVAL, {"festival": "Diwali", "percent": 30}, 30),
        (T.SPECIAL_PRICE, {"item": "Coffee", "price": 75, "usual_price": 100}, 25),
        (T.SPECIAL_PRICE, {"item": "Coffee", "price": 99}, None),
        (T.COMBO, {"includes": "A+B", "price": 499, "usual_price": 999}, 50),
        (T.BUY_X_GET_Y, {"buy_qty": 1, "get_qty": 1}, 50),
        (T.BUY_X_GET_Y, {"buy_qty": 2, "get_qty": 1}, 33),
        (T.VOUCHER, {"mode": "next_visit", "next_visit_percent": 15}, 15),
        (T.VOUCHER, {"mode": "spend_get", "spend": 2000, "voucher": 500}, None),
        (T.FREE_GIFT, {"gift": "Bag"}, None),
        (T.FLAT, {"amount": 100}, None),
    ],
)
def test_discount_percent(offer_type, details, expected):
    assert discount_percent(offer_type, details) == expected


def test_radius_uses_real_distance_nearest_first(world):
    c = world["client"]
    assert _names(c.get("/api/customer/shops/nearby", params={**HERE, "radius": 1000})) == ["Plain Shoes", "Near Shoes"]
    assert _names(c.get("/api/customer/shops/nearby", params={**HERE, "radius": 5000})) == [
        "Plain Shoes", "Near Shoes", "Mid Clothes"]
    res = c.get("/api/customer/shops/nearby", params={**HERE, "radius": 10000})
    assert _names(res) == ["Plain Shoes", "Near Shoes", "Mid Clothes", "Far Shoes"]
    body = res.json()
    assert body["located"] is True and body["radius"] == 10000 and body["total"] == 4
    distances = [s["distance_m"] for s in body["items"]]
    assert distances == sorted(distances)
    assert 300 < distances[1] < 370  # Near Shoes is ~334 m north


def test_default_radius_is_5_km(world):
    res = world["client"].get("/api/customer/shops/nearby", params=HERE)
    assert res.json()["radius"] == 5000
    assert "Far Shoes" not in _names(res)


def test_without_location_all_registered_shops_with_coordinates(world):
    res = world["client"].get("/api/customer/shops/nearby")
    # No coordinates -> left out; inactive owner -> hidden; sorted by name.
    assert _names(res) == ["Far Shoes", "Mid Clothes", "Near Shoes", "Plain Shoes"]
    body = res.json()
    assert body["located"] is False and body["radius"] is None
    assert all(s["distance_m"] is None for s in body["items"])


def test_one_coordinate_is_refused(world):
    res = world["client"].get("/api/customer/shops/nearby", params={"latitude": 23.03})
    assert res.status_code == 422


def test_filters_combine(world):
    c = world["client"]
    far = {**HERE, "radius": 10000}
    assert _names(c.get("/api/customer/shops/nearby", params={**far, "category": "shoes"})) == [
        "Plain Shoes", "Near Shoes", "Far Shoes"]
    assert _names(c.get("/api/customer/shops/nearby", params={**far, "has_active_offers": True})) == [
        "Near Shoes", "Mid Clothes", "Far Shoes"]
    assert _names(c.get("/api/customer/shops/nearby", params={**far, "minimum_discount": 20})) == [
        "Near Shoes", "Mid Clothes"]
    # Near Shoes' 70% offer ended and its 60% offer hasn't started: neither counts.
    assert _names(c.get("/api/customer/shops/nearby", params={**far, "minimum_discount": 50})) == ["Mid Clothes"]
    assert _names(c.get("/api/customer/shops/nearby", params={
        **HERE, "radius": 5000, "category": "shoes", "minimum_discount": 20})) == ["Near Shoes"]
    assert _names(c.get("/api/customer/shops/nearby", params={**far, "category": "nope"})) == []


def test_best_offer_and_counts_use_live_offers_only(world):
    res = world["client"].get("/api/customer/shops/nearby", params={**HERE, "radius": 10000})
    shops = {s["name"]: s for s in res.json()["items"]}
    near = shops["Near Shoes"]
    assert near["active_offer_count"] == 2
    assert near["max_discount"] == 20
    assert near["best_offer"]["title"] == "20 off" and near["best_offer"]["headline"] == "20% OFF"
    assert shops["Plain Shoes"]["best_offer"] is None and shops["Plain Shoes"]["active_offer_count"] == 0
    far = shops["Far Shoes"]
    assert far["best_offer"]["title"] == "Free bag" and far["max_discount"] is None


def test_profile(world):
    c = world["client"]
    res = c.get(f"/api/customer/shops/{world['a']}", params=HERE)
    assert res.status_code == 200
    body = res.json()
    assert body["id"] == world["a"] and body["name"] == "Near Shoes"
    assert body["category"]["slug"] == "shoes"
    assert 300 < body["distance_m"] < 370
    assert body["active_offer_count"] == 2 and body["reel_count"] == 3 and body["is_saved"] is False
    # No own Google Maps link: a free directions link from the coordinates.
    assert body["directions_url"].startswith("https://www.google.com/maps/dir/?api=1&destination=23.033")

    mid = c.get(f"/api/customer/shops/{world['b']}").json()
    assert mid["directions_url"] == "https://maps.example/mid" and mid["distance_m"] is None
    no_coords = c.get(f"/api/customer/shops/{world['e']}").json()
    assert no_coords["directions_url"] is None


def test_missing_and_inactive_shops_are_not_found(world):
    c = world["client"]
    for shop_id in (world["f"], 999_999):
        for suffix in ("", "/offers", "/reels"):
            assert c.get(f"/api/customer/shops/{shop_id}{suffix}").status_code == 404
        assert c.post(f"/api/customer/shops/{shop_id}/save").status_code == 404


def test_profile_offers_are_live_only_best_first(world):
    res = world["client"].get(f"/api/customer/shops/{world['a']}/offers")
    assert res.status_code == 200
    offers = res.json()
    assert [o["title"] for o in offers] == ["20 off", "Free socks"]
    assert all(o["is_active"] for o in offers)
    assert offers[0]["discount_percent"] == 20 and offers[1]["discount_percent"] is None
    assert "image_url" in offers[0]


def test_reels_hide_offers_that_are_not_live(world):
    res = world["client"].get(f"/api/customer/shops/{world['a']}/reels")
    assert res.status_code == 200
    by_caption = {r["caption"]: r for r in res.json()}
    assert by_caption["live reel"]["offer"]["title"] == "20 off"
    assert by_caption["ended reel"]["offer"] is None
    assert by_caption["plain reel"]["offer"] is None


def test_save_toggle(world):
    c, shop = world["client"], world["a"]
    assert c.post(f"/api/customer/shops/{shop}/save").status_code == 201
    again = c.post(f"/api/customer/shops/{shop}/save")
    assert again.status_code == 200 and again.json() == {"saved": True}
    assert c.get(f"/api/customer/shops/{shop}").json()["is_saved"] is True
    assert c.get("/api/customer/dashboard").json()["saved_counts"]["shops"] == 1
    assert c.delete(f"/api/customer/shops/{shop}/save").json() == {"saved": False}
    assert c.delete(f"/api/customer/shops/{shop}/save").status_code == 200
    assert c.get(f"/api/customer/shops/{shop}").json()["is_saved"] is False


def test_only_customers(world, login):
    shop = world["a"]
    anon = TestClient(world["client"].app)
    assert anon.get("/api/customer/shops/nearby").status_code == 401
    keeper = TestClient(world["client"].app)
    login(keeper, "keeper@example.com")
    for path in ("/nearby", f"/{shop}", f"/{shop}/offers", f"/{shop}/reels"):
        assert keeper.get(f"/api/customer/shops{path}").status_code == 403
    assert keeper.post(f"/api/customer/shops/{shop}/save").status_code == 403


def test_offer_image_url_must_be_a_web_link(make_user, login, client):
    owner = make_user(Role.SHOPKEEPER, "owner@example.com")
    with SessionLocal() as db:
        db.add(Shop(owner_id=owner.id, name="Pics", address="1 Road"))
        db.commit()
    login(client, "owner@example.com")
    body = {"offer_type": "percentage", "details": {"percent": 10}, "start_date": str(TODAY), "end_date": str(TODAY)}
    bad = client.post("/api/shopkeeper/offers", json={**body, "image_url": "javascript:alert(1)"})
    assert bad.status_code == 422
    good = client.post("/api/shopkeeper/offers", json={**body, "image_url": "https://img.example/a.jpg"})
    assert good.status_code == 201 and good.json()["image_url"] == "https://img.example/a.jpg"


def test_nearby_says_what_a_shop_sells(world):
    """Count, lowest price and up to three photos, from visible items only, in the shop's order."""
    with SessionLocal() as db:
        d = world["d"]
        db.add_all([
            CatalogItem(shop_id=d, name="Boot", price=1299, position=2, image_url="/api/media/boot.jpg"),
            CatalogItem(shop_id=d, name="Slipper", price=199.5, position=1, image_url="/api/media/slipper.jpg"),
            CatalogItem(shop_id=d, name="Sandal", price=450, position=3, image_url="/api/media/sandal.jpg"),
            CatalogItem(shop_id=d, name="Sneaker", price=900, position=4, image_url="/api/media/sneaker.jpg"),
            CatalogItem(shop_id=d, name="Lace", price=0, position=5),
            CatalogItem(shop_id=d, name="Custom pair", price=None, price_type="on_request", position=0),
            CatalogItem(shop_id=d, name="Hidden", price=5, is_visible=False, image_url="/api/media/hidden.jpg"),
            CatalogItem(shop_id=world["b"], name="Tailoring", price=None, price_type="on_request"),
        ])
        db.commit()
    res = world["client"].get("/api/customer/shops/nearby", params={**HERE, "radius": 5000})
    shops = {s["name"]: s for s in res.json()["items"]}
    plain = shops["Plain Shoes"]
    assert plain["best_offer"] is None
    assert plain["item_count"] == 6
    assert plain["price_from"] == "From ₹199.50"
    assert [p["name"] for p in plain["item_photos"]] == ["Slipper", "Boot", "Sandal"]
    assert (shops["Mid Clothes"]["item_count"], shops["Mid Clothes"]["price_from"]) == (1, None)
    near = shops["Near Shoes"]
    assert (near["item_count"], near["price_from"], near["item_photos"]) == (0, None, [])
