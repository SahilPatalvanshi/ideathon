"""Rich profiles, profile photos and audience insights (spec 016)."""

import subprocess
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.insights import breakdowns
from app.models import Offer, OfferView, Role, Shop, User
from app.offers.types import OfferType
from app.reels.media import ffmpeg_exe
from app.users.photos import photo_path
from tests.test_my_shop import _shop_body, cats  # noqa: F401  (fixture)


def _client() -> TestClient:
    from app.main import app
    return TestClient(app)


# ---------- profile details ----------

def test_profile_details_are_saved_and_checked(client, make_user, login):
    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    body = {"gender": "female", "date_of_birth": "2001-05-14", "interests": ["fashion-footwear", "food-restaurants"],
            "preferred_language": "gu", "bio": "  Loves street food  "}
    me = client.patch("/api/auth/me", json=body).json()
    assert me["gender"] == "female" and me["date_of_birth"] == "2001-05-14"
    assert me["interests"] == ["fashion-footwear", "food-restaurants"]
    assert me["preferred_language"] == "gu" and me["bio"] == "Loves street food"
    assert me["photo_url"] is None and "photo_file" not in me

    # Clearing optional fields works; blanking the name is ignored.
    me = client.patch("/api/auth/me", json={"gender": None, "bio": "", "full_name": None}).json()
    assert me["gender"] is None and me["bio"] is None and me["full_name"]


def test_profile_details_reject_bad_values(client, make_user, login):
    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    too_young = (date.today() - timedelta(days=365 * 10)).isoformat()
    bad = [
        {"gender": "robot"},
        {"date_of_birth": too_young},
        {"date_of_birth": (date.today() + timedelta(days=1)).isoformat()},
        {"interests": ["fashion-footwear", "nope"]},
        {"interests": ["food-restaurants", "fashion-footwear", "salon-beauty", "car-bike-service",
                       "health-fitness", "x"]},
        {"preferred_language": "fr"},
        {"bio": "x" * 161},
    ]
    for body in bad:
        assert client.patch("/api/auth/me", json=body).status_code == 422, body


# ---------- photo ----------

def _image(tmp_path: Path, name: str = "face.png") -> bytes:
    out = tmp_path / name
    subprocess.run([ffmpeg_exe(), "-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=orange:s=640x400",
                    "-frames:v", "1", str(out)], check=True)
    return out.read_bytes()


def test_photo_upload_replace_serve_and_remove(client, make_user, login, tmp_path):
    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    png = _image(tmp_path)

    first = client.post("/api/auth/me/photo", files={"file": ("me.png", png, "image/png")})
    assert first.status_code == 200, first.text
    url = first.json()["photo_url"]
    with SessionLocal() as db:
        first_file = db.query(User).filter_by(email="c@example.com").one().photo_file
    served = client.get(url)
    assert served.status_code == 200 and served.content[:3] == b"\xff\xd8\xff"  # re-encoded to JPEG

    second = client.post("/api/auth/me/photo", files={"file": ("me2.png", png, "image/png")}).json()
    assert second["photo_url"] != url
    assert photo_path(first_file) is None  # the old file is gone

    assert _client().get(second["photo_url"]).status_code == 401  # logged-in users only
    removed = client.delete("/api/auth/me/photo").json()
    assert removed["photo_url"] is None


def test_photo_upload_rejects_non_images_and_big_files(client, make_user, login):
    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    res = client.post("/api/auth/me/photo", files={"file": ("x.png", b"not an image at all", "image/png")})
    assert res.status_code == 422 and "JPEG, PNG or WebP" in res.text
    big = b"\x89PNG\r\n\x1a\n" + b"0" * (3 * 1024 * 1024 + 10)
    res = client.post("/api/auth/me/photo", files={"file": ("big.png", big, "image/png")})
    assert res.status_code == 422 and "3 MB" in res.text


# ---------- breakdowns ----------

def _person(**kw) -> User:
    return User(email="x@example.com", full_name="X", password_hash="x", role=Role.CUSTOMER, **kw)


def test_breakdowns_group_people_and_hide_small_audiences():
    today = date(2026, 12, 20)
    people = [
        _person(gender="female", date_of_birth=date(2004, 1, 1), area="bopal", interests=["food-restaurants"],
                preferred_language="gu"),
        _person(gender="female", date_of_birth=date(1995, 6, 1), area="Bopal", interests=["food-restaurants"]),
        _person(gender="male", date_of_birth=date(1980, 1, 1), area="Satellite", preferred_language="en"),
        _person(gender="prefer_not", area=None),
    ]
    assert breakdowns(people, today).enough is False
    people.append(_person(gender="non_binary", date_of_birth=date(1960, 3, 3), area="Satellite"))
    b = breakdowns(people, today)
    assert b.enough
    assert {x.key: x.count for x in b.gender} == {"female": 2, "male": 1, "non_binary": 1, "not_said": 1}
    assert {x.key: x.count for x in b.age} == {"u18": 0, "18-24": 1, "25-34": 1, "35-44": 0, "45-54": 1,
                                               "55+": 1, "not_said": 1}
    assert [(x.label, x.count) for x in b.area] == [("Bopal", 2), ("Satellite", 2), ("Not said", 1)]
    assert b.interests[0].label == "Food & Restaurants" and b.interests[0].count == 2
    assert {x.key: x.count for x in b.language}["not_said"] == 3


# ---------- endpoints ----------

def test_shop_insights_count_this_shop_only(make_user, login, cats):  # noqa: F811
    keeper, other = _client(), _client()
    for c, email in ((keeper, "k1@example.com"), (other, "k2@example.com")):
        make_user(Role.SHOPKEEPER, email)
        login(c, email)
        assert c.post("/api/shopkeeper/shop", json=_shop_body(cats, name=email)).status_code == 201

    customers = [make_user(Role.CUSTOMER, f"c{n}@example.com") for n in range(6)]
    now = datetime.now(UTC)
    with SessionLocal() as db:
        mine, theirs = db.query(Shop).order_by(Shop.id).all()
        offers = []
        for shop in (mine, theirs):
            offer = Offer(shop_id=shop.id, title=f"Deal {shop.id}", offer_type=OfferType.CUSTOM, badge_text="DEAL",
                          details={}, start_date=date.today(), end_date=date.today() + timedelta(days=5))
            db.add(offer)
            offers.append(offer)
        db.flush()
        for n, c in enumerate(customers):
            user = db.get(User, c.id)
            user.gender = "female" if n % 2 else "male"
            db.add(OfferView(offer_id=offers[0].id, user_id=c.id, viewed_at=now - timedelta(days=n)))
        # 40 days ago: outside 30 days, inside the previous 30. Another shop's view never counts.
        db.add(OfferView(offer_id=offers[0].id, user_id=customers[0].id, viewed_at=now - timedelta(days=40)))
        db.add(OfferView(offer_id=offers[1].id, user_id=customers[0].id, viewed_at=now))
        db.get(User, customers[5].id).is_active = False  # their activity counts, but not as a person
        db.commit()

    data = keeper.get("/api/shopkeeper/insights?days=30").json()
    assert data["totals"]["offer_views"] == 6 and data["totals"]["people"] == 5
    assert data["previous"]["offer_views"] == 1
    assert len(data["daily"]) == 30 and sum(d["offer_views"] for d in data["daily"]) == 6
    assert data["audience"]["enough"] is True
    assert {b["key"]: b["count"] for b in data["audience"]["gender"]}["male"] == 3
    assert data["top_offers"][0]["views"] == 6

    week = keeper.get("/api/shopkeeper/insights?days=7").json()
    assert len(week["daily"]) == 7
    assert keeper.get("/api/shopkeeper/insights?days=12").status_code == 422


def test_insights_role_checks(client, make_user, login):
    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    assert client.get("/api/shopkeeper/insights").status_code == 403
    assert client.get("/api/admin/insights").status_code == 403

    keeper = _client()
    make_user(Role.SHOPKEEPER, "k@example.com")
    login(keeper, "k@example.com")
    assert keeper.get("/api/shopkeeper/insights").status_code == 404  # no shop yet
    assert keeper.get("/api/admin/insights").status_code == 403


def test_admin_insights_cover_the_platform(make_user, login):
    admin = _client()
    make_user(Role.ADMIN, "a@example.com")
    login(admin, "a@example.com")
    for n in range(3):
        make_user(Role.CUSTOMER, f"c{n}@example.com")
    data = admin.get("/api/admin/insights?days=7").json()
    assert data["customers"] == 3 and len(data["signups"]) == 7
    assert sum(p["customers"] for p in data["signups"]) == 3
    assert data["breakdowns"]["enough"] is False  # fewer than 5 customers
