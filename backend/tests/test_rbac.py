import pytest

from app.models import Role

ROLE_ENDPOINTS = {
    Role.ADMIN: ["/api/admin/stats", "/api/admin/users"],
    Role.SHOPKEEPER: ["/api/shopkeeper/dashboard"],
    Role.CUSTOMER: ["/api/customer/dashboard"],
}


@pytest.mark.parametrize("role", list(Role))
def test_each_role_reaches_only_its_own_endpoints(client, make_user, login, role):
    user = make_user(role)
    assert login(client, user.email).status_code == 200

    for endpoint_role, endpoints in ROLE_ENDPOINTS.items():
        for url in endpoints:
            expected = 200 if endpoint_role == role else 403
            assert client.get(url).status_code == expected, f"{role} -> {url}"


@pytest.mark.parametrize("url", [u for urls in ROLE_ENDPOINTS.values() for u in urls])
def test_logged_out_gets_401(client, url):
    assert client.get(url).status_code == 401


def test_categories_are_public(client):
    assert client.get("/api/categories").status_code == 200


def test_shopkeeper_without_shop_gets_empty_dashboard(client, make_user, login):
    make_user(Role.SHOPKEEPER)
    login(client, "shopkeeper@example.com")
    data = client.get("/api/shopkeeper/dashboard").json()
    assert data["shop"] is None
    assert data["totals"]["reels"] == 0


def test_admin_manages_users(client, make_user, login):
    make_user(Role.ADMIN)
    customer = make_user(Role.CUSTOMER)
    login(client, "admin@example.com")

    page = client.get("/api/admin/users", params={"role": "customer"}).json()
    assert page["total"] == 1 and page["items"][0]["id"] == customer.id

    res = client.patch(f"/api/admin/users/{customer.id}", json={"is_active": False})
    assert res.status_code == 200 and res.json()["is_active"] is False

    # The deactivated customer is locked out.
    other = client.__class__(client.app)
    assert login(other, customer.email).status_code == 403


def test_deactivation_blocks_existing_session(client, make_user, login):
    admin_client = client.__class__(client.app)
    make_user(Role.ADMIN)
    customer = make_user(Role.CUSTOMER)
    login(client, customer.email)
    login(admin_client, "admin@example.com")

    admin_client.patch(f"/api/admin/users/{customer.id}", json={"is_active": False})
    assert client.get("/api/customer/dashboard").status_code == 401
    assert client.post("/api/auth/refresh").status_code == 401


def test_role_change_applies_immediately(client, make_user, login):
    admin_client = client.__class__(client.app)
    make_user(Role.ADMIN)
    customer = make_user(Role.CUSTOMER)
    login(client, customer.email)
    login(admin_client, "admin@example.com")

    admin_client.patch(f"/api/admin/users/{customer.id}", json={"role": "shopkeeper"})
    # The old access token still says "customer", but the role is read from the database.
    assert client.get("/api/customer/dashboard").status_code == 403
    assert client.get("/api/shopkeeper/dashboard").status_code == 200


def test_admin_cannot_demote_or_deactivate_self(client, make_user, login):
    admin = make_user(Role.ADMIN)
    login(client, admin.email)
    assert client.patch(f"/api/admin/users/{admin.id}", json={"is_active": False}).status_code == 400
    assert client.patch(f"/api/admin/users/{admin.id}", json={"role": "customer"}).status_code == 400


def test_admin_creates_admin_but_others_cannot(client, make_user, login):
    make_user(Role.ADMIN)
    make_user(Role.CUSTOMER)
    body = {"email": "second.admin@example.com", "password": "Secret123", "full_name": "Second Admin"}

    login(client, "customer@example.com")
    assert client.post("/api/admin/users", json=body).status_code == 403

    client.cookies.clear()
    login(client, "admin@example.com")
    res = client.post("/api/admin/users", json=body)
    assert res.status_code == 201 and res.json()["role"] == "admin"
