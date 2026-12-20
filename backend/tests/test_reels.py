"""Reels (spec 012): upload and processing, limits, ownership, feed, engagement, comments, reports."""

import subprocess
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.models import CatalogItem, Category, Offer, Reel, ReelReport, Role, Shop
from app.offers.types import OfferType as T
from app.reels import media

TODAY = date.today()
HERE = {"latitude": 23.0300, "longitude": 72.5100}


def _clip(folder: Path, name: str, seconds: float, size: str = "160x284") -> Path:
    path = folder / name
    subprocess.run(
        [media.ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y",
         "-f", "lavfi", "-i", f"testsrc2=s={size}:r=10:d={seconds}",
         "-f", "lavfi", "-i", f"sine=f=440:d={seconds}",
         "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(path)],
        check=True, capture_output=True,
    )
    return path


@pytest.fixture(scope="module")
def clips(tmp_path_factory) -> dict[str, Path]:
    folder = tmp_path_factory.mktemp("clips")
    fake = folder / "fake.mp4"
    fake.write_bytes(b"%PDF-1.7 definitely not a video" * 10)
    return {
        "short": _clip(folder, "short.mp4", 2),
        "long": _clip(folder, "long.mp4", 95, "32x32"),
        "fake": fake,
    }


def _client(login, email: str) -> TestClient:
    c = TestClient(app)
    assert login(c, email).status_code == 200
    return c


@pytest.fixture
def world(make_user, login):
    """Two shops (near and far from HERE), a customer and an admin."""
    near_owner = make_user(Role.SHOPKEEPER, "near@example.com")
    far_owner = make_user(Role.SHOPKEEPER, "far@example.com")
    make_user(Role.SHOPKEEPER, "noshop@example.com")
    make_user(Role.CUSTOMER, "priya@example.com")
    make_user(Role.CUSTOMER, "rohan@example.com")
    make_user(Role.ADMIN, "admin@example.com")
    with SessionLocal() as db:
        shoes = Category(name="Shoes", slug="shoes", icon="footprints")
        food = Category(name="Food", slug="food", icon="utensils")
        near = Shop(owner_id=near_owner.id, name="Near Shoes", category=shoes, address="x", area="Satellite",
                    latitude=23.0330, longitude=72.5100)
        far = Shop(owner_id=far_owner.id, name="Far Food", category=food, address="y", area="Paldi",
                   latitude=23.1300, longitude=72.5100)
        db.add_all([near, far])
        db.flush()
        live = Offer(shop_id=near.id, title="20 off", offer_type=T.PERCENTAGE, details={"percent": 20},
                     start_date=TODAY - timedelta(days=1), end_date=TODAY + timedelta(days=5))
        ended = Offer(shop_id=near.id, title="Old", offer_type=T.PERCENTAGE, details={"percent": 50},
                      start_date=TODAY - timedelta(days=9), end_date=TODAY - timedelta(days=1))
        foreign = Offer(shop_id=far.id, title="Far deal", offer_type=T.PERCENTAGE, details={"percent": 10},
                        start_date=TODAY - timedelta(days=1), end_date=TODAY + timedelta(days=5))
        items = [CatalogItem(shop_id=near.id, name=f"Shoe {n}", price=999 + n) for n in range(6)]
        far_item = CatalogItem(shop_id=far.id, name="Pizza", price=299)
        db.add_all([live, ended, foreign, *items, far_item])
        db.commit()
        ids = {
            "near": near.id, "far": far.id, "live": live.id, "ended": ended.id, "foreign": foreign.id,
            "items": [i.id for i in items], "far_item": far_item.id,
        }
    return {
        **ids,
        "keeper": _client(login, "near@example.com"),
        "far_keeper": _client(login, "far@example.com"),
        "customer": _client(login, "priya@example.com"),
        "customer2": _client(login, "rohan@example.com"),
        "admin": _client(login, "admin@example.com"),
        "login": login,
    }


def _upload(client: TestClient, path: Path, **fields):
    with path.open("rb") as f:
        return client.post("/api/shopkeeper/reels", files={"video": (path.name, f, "video/mp4")}, data=fields)


def _db_reel(shop_id: int, caption: str, status: str = "live", **kw) -> int:
    with SessionLocal() as db:
        reel = Reel(shop_id=shop_id, caption=caption, status=status, video_file="none.mp4", **kw)
        db.add(reel)
        db.commit()
        return reel.id


# ---------- US1: shopkeeper uploads ----------

def test_upload_processes_to_live_with_offer_and_products(world, clips):
    res = _upload(world["keeper"], clips["short"], caption="  New kicks  ", offer_id=world["live"],
                  product_ids=",".join(map(str, world["items"][:2])))
    assert res.status_code == 202, res.text
    reel_id = res.json()["id"]
    # TestClient runs background tasks before returning, so processing is already done.
    reel = world["keeper"].get(f"/api/shopkeeper/reels/{reel_id}").json()
    assert reel["status"] == "live", reel
    assert reel["caption"] == "New kicks"
    assert reel["offer"]["title"] == "20 off"
    assert [p["name"] for p in reel["products"]] == ["Shoe 0", "Shoe 1"]
    assert 1.5 <= reel["duration_seconds"] <= 2.5

    video = world["keeper"].get(reel["video_url"], headers={"Range": "bytes=0-99"})
    assert video.status_code == 206 and len(video.content) == 100
    assert world["keeper"].get(reel["thumbnail_url"]).headers["content-type"] == "image/jpeg"
    assert not list((media.tmp_dir()).iterdir()), "upload temp files are cleaned up"


def test_upload_limits(world, clips):
    keeper = world["keeper"]
    fake = _upload(keeper, clips["fake"])
    assert fake.status_code == 415 and "not a supported video" in fake.json()["detail"]
    long = _upload(keeper, clips["long"])
    assert long.status_code == 422 and "90 seconds" in long.json()["detail"]
    big = keeper.post("/api/shopkeeper/reels", files={"video": ("big.mp4", b"x", "video/mp4")},
                      headers={"content-length": str(60 * 1024 * 1024)})
    assert big.status_code in (400, 413)
    assert keeper.get("/api/shopkeeper/reels").json() == []


def test_upload_rejects_foreign_or_ended_offer_and_products(world, clips):
    keeper = world["keeper"]
    assert _upload(keeper, clips["short"], offer_id=world["foreign"]).status_code == 422
    assert _upload(keeper, clips["short"], offer_id=world["ended"]).status_code == 422
    assert _upload(keeper, clips["short"], product_ids=str(world["far_item"])).status_code == 422
    six = ",".join(map(str, world["items"]))
    assert _upload(keeper, clips["short"], product_ids=six).status_code == 422


def test_only_shopkeepers_with_a_shop_upload(world, clips, login):
    assert _upload(world["customer"], clips["short"]).status_code == 403
    assert _upload(world["admin"], clips["short"]).status_code == 403
    assert _upload(_client(login, "noshop@example.com"), clips["short"]).status_code == 400


def test_edit_and_delete_own_reel_only(world, clips):
    reel_id = _upload(world["keeper"], clips["short"]).json()["id"]
    url = f"/api/shopkeeper/reels/{reel_id}"
    res = world["keeper"].patch(url, json={"caption": "Edited", "offer_id": world["live"],
                                           "product_ids": [world["items"][3]]})
    assert res.status_code == 200, res.text
    assert res.json()["caption"] == "Edited" and res.json()["products"][0]["name"] == "Shoe 3"
    assert world["keeper"].patch(url, json={"offer_id": None}).json()["offer"] is None

    assert world["far_keeper"].get(url).status_code == 404
    assert world["far_keeper"].patch(url, json={"caption": "x"}).status_code == 404
    assert world["far_keeper"].delete(url).status_code == 404

    with SessionLocal() as db:
        files = [db.get(Reel, reel_id).video_file, db.get(Reel, reel_id).thumbnail_file]
    assert all(media.media_path(f) for f in files)
    assert world["keeper"].delete(url).status_code == 204
    assert not any(media.media_path(f) for f in files)


# ---------- US2: customer feed ----------

def test_feed_orders_near_first_and_hides_non_live(world):
    far_new = _db_reel(world["far"], "far new")
    near_old = _db_reel(world["near"], "near old")
    _db_reel(world["near"], "processing", status="processing")
    _db_reel(world["near"], "hidden", status="hidden")
    _db_reel(world["near"], "failed", status="failed")
    with SessionLocal() as db:  # make the near reel older than the far one
        db.get(Reel, near_old).created_at = db.get(Reel, far_new).created_at - timedelta(days=3)
        db.commit()

    customer = world["customer"]
    located = customer.get("/api/customer/reels", params=HERE).json()
    assert [r["caption"] for r in located["items"]] == ["near old", "far new"]
    assert located["items"][0]["distance_m"] < 1000 and located["located"] is True

    plain = customer.get("/api/customer/reels").json()
    assert [r["caption"] for r in plain["items"]] == ["far new", "near old"]

    shoes = customer.get("/api/customer/reels", params={"category": "shoes"}).json()
    assert [r["caption"] for r in shoes["items"]] == ["near old"]

    page = customer.get("/api/customer/reels", params={"limit": 1}).json()
    assert len(page["items"]) == 1 and page["next_offset"] == 1

    shop_page = customer.get(f"/api/customer/shops/{world['near']}/reels").json()
    assert [r["caption"] for r in shop_page] == ["near old"]


def test_customer_never_sees_ended_offer_or_hidden_reel_media(world):
    with_ended = _db_reel(world["near"], "ended offer", offer_id=world["ended"])
    hidden = _db_reel(world["near"], "hidden", status="hidden")
    customer = world["customer"]
    assert customer.get(f"/api/customer/reels/{with_ended}").json()["offer"] is None
    assert customer.get(f"/api/customer/reels/{hidden}").status_code == 404
    assert customer.get(f"/api/reels/{hidden}/video").status_code == 404
    # The owner still sees it in their list, offer included.
    mine = {r["caption"]: r for r in world["keeper"].get("/api/shopkeeper/reels").json()}
    assert mine["hidden"]["status"] == "hidden" and mine["ended offer"]["offer"]["title"] == "Old"


def test_inactive_shop_reels_disappear(world):
    reel = _db_reel(world["far"], "far")
    with SessionLocal() as db:
        db.get(Shop, world["far"]).owner.is_active = False
        db.commit()
    assert world["customer"].get(f"/api/customer/reels/{reel}").status_code == 404
    assert world["customer"].get("/api/customer/reels").json()["items"] == []


# ---------- US3: engagement ----------

def test_like_save_view_share(world):
    reel = _db_reel(world["near"], "r")
    c = world["customer"]
    base = f"/api/customer/reels/{reel}"
    assert c.post(f"{base}/like").json() == {"liked": True, "likes": 1}
    assert c.post(f"{base}/like").json() == {"liked": True, "likes": 1}  # once per customer
    assert world["customer2"].post(f"{base}/like").json()["likes"] == 2
    assert c.delete(f"{base}/like").json() == {"liked": False, "likes": 1}

    assert c.post(f"{base}/save").json() == {"saved": True}
    one = c.get(base).json()
    assert one["saved"] is True and one["saves"] == 1 and one["liked"] is False

    assert c.post(f"{base}/view").json()["count"] == 1
    assert c.post(f"{base}/view").json()["count"] == 1  # unique per customer
    assert c.post(f"{base}/share").json()["count"] == 1
    assert c.delete(f"{base}/save").json() == {"saved": False}

    assert world["keeper"].post(f"{base}/like").status_code == 403


def test_comments_and_shop_replies(world):
    reel = _db_reel(world["near"], "r")
    c, c2, keeper = world["customer"], world["customer2"], world["keeper"]
    base = f"/api/customer/reels/{reel}/comments"
    assert c.post(base, json={"body": "   "}).status_code == 422
    assert c.post(base, json={"body": "x" * 301}).status_code == 422
    first = c.post(base, json={"body": "<b>Nice</b> shoes!"}).json()
    second = c2.post(base, json={"body": "Price?"}).json()

    reply = keeper.post(f"/api/shopkeeper/reels/{reel}/comments/{second['id']}/replies", json={"body": "₹999"})
    assert reply.status_code == 201 and reply.json()["is_shop"] is True

    listed = c.get(base).json()
    assert [x["body"] for x in listed] == ["Price?", "<b>Nice</b> shoes!"]
    assert listed[0]["replies"][0]["author_name"] == "Near Shoes" and listed[1]["is_mine"] is True
    assert c.get(f"/api/customer/reels/{reel}").json()["comments"] == 3

    # Customers delete only their own; the other shop can't touch these comments.
    assert c.delete(f"{base}/{second['id']}").status_code == 404
    assert world["far_keeper"].delete(f"/api/shopkeeper/reels/{reel}/comments/{first['id']}").status_code == 404
    assert c.delete(f"{base}/{first['id']}").status_code == 204
    # The shop deletes a comment with its reply.
    assert keeper.delete(f"/api/shopkeeper/reels/{reel}/comments/{second['id']}").status_code == 204
    assert c.get(base).json() == []
    assert c.get(f"/api/customer/reels/{reel}").json()["comments"] == 0


# ---------- US4: reports ----------

def test_report_once_and_admin_moderation(world):
    reel = _db_reel(world["near"], "r")
    c = world["customer"]
    url = f"/api/customer/reels/{reel}/report"
    assert c.post(url, json={"reason": "other"}).status_code == 422  # note needed
    assert c.post(url, json={"reason": "spam"}).status_code == 201
    assert c.post(url, json={"reason": "spam"}).status_code == 409
    assert world["customer2"].post(url, json={"reason": "wrong_offer", "note": "Ended"}).status_code == 201
    assert c.get(f"/api/customer/reels/{reel}").json()["reported"] is True
    # Reports never hide a reel on their own.
    assert c.get(f"/api/customer/reels/{reel}").status_code == 200

    assert c.get("/api/admin/reports").status_code == 403
    assert world["keeper"].post(f"/api/admin/reels/{reel}/hide").status_code == 403

    admin = world["admin"]
    queue = admin.get("/api/admin/reports").json()
    assert len(queue) == 1 and queue[0]["open_count"] == 2
    assert {r["reason"] for r in queue[0]["reports"]} == {"spam", "wrong_offer"}

    assert admin.post(f"/api/admin/reels/{reel}/hide").json()["status"] == "hidden"
    assert c.get(f"/api/customer/reels/{reel}").status_code == 404
    assert admin.get("/api/admin/reports").json() == []
    closed = admin.get("/api/admin/reports", params={"status": "closed"}).json()
    assert {r["status"] for r in closed[0]["reports"]} == {"resolved"}

    assert admin.post(f"/api/admin/reels/{reel}/restore").json()["status"] == "live"
    assert c.get(f"/api/customer/reels/{reel}").status_code == 200


def test_dismiss_keeps_reel_live(world):
    reel = _db_reel(world["near"], "r")
    world["customer"].post(f"/api/customer/reels/{reel}/report", json={"reason": "inappropriate"})
    assert world["admin"].post(f"/api/admin/reels/{reel}/dismiss").json()["status"] == "live"
    with SessionLocal() as db:
        assert db.query(ReelReport).one().status == "dismissed"


# ---------- US5: insights ----------

def test_shopkeeper_dashboard_counts(world):
    reel = _db_reel(world["near"], "r")
    c = world["customer"]
    c.post(f"/api/customer/reels/{reel}/like")
    c.post(f"/api/customer/reels/{reel}/view")
    c.post(f"/api/customer/reels/{reel}/save")
    c.post(f"/api/customer/reels/{reel}/share")
    c.post(f"/api/customer/reels/{reel}/comments", json={"body": "hi"})
    totals = world["keeper"].get("/api/shopkeeper/dashboard").json()["totals"]
    assert {k: totals[k] for k in ("reels", "views", "likes", "reel_saves", "reel_comments", "reel_shares")} == {
        "reels": 1, "views": 1, "likes": 1, "reel_saves": 1, "reel_comments": 1, "reel_shares": 1,
    }
