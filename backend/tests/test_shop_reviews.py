"""Star ratings and reviews of shops, given by customers."""

from sqlalchemy import func, select

from app.db import SessionLocal
from app.models import Role, Shop, ShopReview, User
from scripts.seed_reviews import seed_reviews


def _shop(make_user, email="owner@example.com", name="Kurti House") -> int:
    owner = make_user(Role.MERCHANT, email)
    with SessionLocal() as db:
        shop = Shop(owner_id=owner.id, name=name, address="1 Road", latitude=23.03, longitude=72.517)
        db.add(shop)
        db.commit()
        return shop.id


def test_rate_edit_and_remove(client, make_user, login):
    shop_id = _shop(make_user)
    url = f"/api/customer/shops/{shop_id}/reviews"
    for n in (1, 2):
        make_user(Role.CUSTOMER, f"c{n}@example.com")

    login(client, "c1@example.com")
    empty = client.get(url).json()
    assert empty["average"] is None and empty["count"] == 0 and empty["mine"] is None and empty["items"] == []
    assert client.get(f"/api/customer/shops/{shop_id}").json()["rating"] is None

    assert client.put(f"{url}/mine", json={"stars": 5, "body": "  Great shop  "}).json()["mine"]["body"] == "Great shop"
    login(client, "c2@example.com")
    page = client.put(f"{url}/mine", json={"stars": 2, "body": " "}).json()
    assert page["average"] == 3.5 and page["count"] == 2
    assert page["breakdown"] == {"5": 1, "4": 0, "3": 0, "2": 1, "1": 0}
    assert [(r["stars"], r["body"], r["is_mine"]) for r in page["items"]] == [(2, None, True), (5, "Great shop", False)]
    assert "email" not in page["items"][0]

    # Rating again changes the same review.
    page = client.put(f"{url}/mine", json={"stars": 4, "body": "Better now"}).json()
    assert page["average"] == 4.5 and page["count"] == 2
    profile = client.get(f"/api/customer/shops/{shop_id}").json()
    assert (profile["rating"], profile["rating_count"]) == (4.5, 2)
    nearby = client.get("/api/customer/shops/nearby").json()["items"][0]
    assert (nearby["rating"], nearby["rating_count"]) == (4.5, 2)

    page = client.delete(f"{url}/mine").json()
    assert page["average"] == 5.0 and page["count"] == 1 and page["mine"] is None


def test_bad_reviews_and_wrong_people_are_refused(client, make_user, login):
    shop_id = _shop(make_user)
    url = f"/api/customer/shops/{shop_id}/reviews"
    assert client.get(url).status_code == 401
    login(client, "owner@example.com")
    assert client.put(f"{url}/mine", json={"stars": 5}).status_code == 403

    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    for bad in ({"stars": 0}, {"stars": 6}, {"stars": 4.5}, {"body": "No stars"}, {"stars": 5, "body": "x" * 501}):
        assert client.put(f"{url}/mine", json=bad).status_code == 422
    assert client.put("/api/customer/shops/9999/reviews/mine", json={"stars": 5}).status_code == 404

    with SessionLocal() as db:
        db.query(User).filter_by(email="owner@example.com").one().is_active = False
        db.commit()
    assert client.get(url).status_code == 404


def test_merchant_reads_only_their_own_reviews(client, make_user, login):
    shop_id = _shop(make_user)
    other_id = _shop(make_user, "owner2@example.com", "Oven Story")
    make_user(Role.MERCHANT, "new@example.com")
    make_user(Role.CUSTOMER, "c@example.com")
    url = "/api/merchant/shop/reviews"
    assert client.get(url).status_code == 401

    login(client, "owner@example.com")
    empty = client.get(url).json()
    assert (empty["average"], empty["count"], empty["items"]) == (None, 0, [])
    dash = client.get("/api/merchant/dashboard").json()
    assert (dash["rating"], dash["rating_count"]) == (None, 0)

    login(client, "c@example.com")
    assert client.get(url).status_code == 403
    client.put(f"/api/customer/shops/{shop_id}/reviews/mine", json={"stars": 4, "body": "Nice"})
    client.put(f"/api/customer/shops/{other_id}/reviews/mine", json={"stars": 1, "body": "Other shop"})

    login(client, "owner@example.com")
    page = client.get(url).json()
    assert (page["average"], page["count"], page["mine"]) == (4.0, 1, None)
    assert [(r["stars"], r["body"], r["is_mine"]) for r in page["items"]] == [(4, "Nice", False)]
    assert "email" not in page["items"][0]
    dash = client.get("/api/merchant/dashboard").json()
    assert (dash["rating"], dash["rating_count"]) == (4.0, 1)
    assert client.delete(f"/api/customer/shops/{shop_id}/reviews/mine").status_code == 403

    login(client, "new@example.com")
    assert client.get(url).status_code == 404


def test_dummy_reviews_are_added_once(make_user):
    _shop(make_user)
    _shop(make_user, "owner2@example.com", "Oven Story")
    for n in range(20):
        make_user(Role.CUSTOMER, f"customer{n}@example.com")
    with SessionLocal() as db:
        customers = list(db.scalars(select(User).where(User.role == Role.CUSTOMER)))
        shops = list(db.scalars(select(Shop)))
        added = seed_reviews(db, customers, shops)
        assert added >= 10
        assert seed_reviews(db, customers, shops) == 0
        per_shop = db.execute(select(func.count()).select_from(ShopReview).group_by(ShopReview.shop_id)).scalars().all()
        assert len(per_shop) == 2 and all(5 <= n <= 18 for n in per_shop)
