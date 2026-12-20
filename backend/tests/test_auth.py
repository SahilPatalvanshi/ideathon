from app.models import Role


def _replace_cookie(client, name, value):
    """Swap one cookie for a new value (cookies.set alone would add a duplicate)."""
    current = {c.name: c.value for c in client.cookies.jar}
    current[name] = value
    client.cookies.clear()
    for key, val in current.items():
        client.cookies.set(key, val)


def _signup(client, **overrides):
    body = {
        "email": "new.customer@example.com",
        "password": "Secret123",
        "full_name": "New Customer",
        "role": "customer",
        "city": "Ahmedabad",
    }
    body.update(overrides)
    return client.post("/api/auth/register", json=body)


def test_register_customer_logs_in_straight_away(client):
    res = _signup(client)
    assert res.status_code == 201
    assert res.json()["role"] == "customer"
    assert "access_token" in client.cookies and "refresh_token" in client.cookies
    assert client.get("/api/auth/me").json()["email"] == "new.customer@example.com"


def test_register_shopkeeper(client):
    res = _signup(client, email="shop@example.com", role="shopkeeper")
    assert res.status_code == 201
    assert res.json()["role"] == "shopkeeper"


def test_register_as_admin_is_rejected(client):
    res = _signup(client, role="admin")
    assert res.status_code == 422


def test_register_duplicate_email_case_insensitive(client):
    assert _signup(client).status_code == 201
    client.cookies.clear()
    assert _signup(client, email="NEW.Customer@example.com").status_code == 409


def test_register_weak_password_rejected(client):
    assert _signup(client, password="onlyletters").status_code == 422
    assert _signup(client, password="short1").status_code == 422


def test_login_sets_httponly_cookies(client, make_user, login):
    make_user(Role.CUSTOMER)
    res = login(client, "customer@example.com")
    assert res.status_code == 200
    set_cookie = ", ".join(res.headers.get_list("set-cookie")).lower()
    assert "access_token=" in set_cookie and "refresh_token=" in set_cookie
    assert set_cookie.count("httponly") == 2
    assert "samesite=lax" in set_cookie


def test_login_wrong_password_and_unknown_email(client, make_user, login):
    make_user(Role.CUSTOMER)
    assert login(client, "customer@example.com", "WrongPass1").status_code == 401
    assert login(client, "nobody@example.com").status_code == 401


def test_deactivated_user_cannot_login(client, make_user, login):
    make_user(Role.CUSTOMER, is_active=False)
    assert login(client, "customer@example.com").status_code == 403


def test_me_requires_login(client):
    assert client.get("/api/auth/me").status_code == 401


def test_update_profile(client, make_user, login):
    make_user(Role.CUSTOMER)
    login(client, "customer@example.com")
    res = client.patch("/api/auth/me", json={"full_name": "  Priya S  ", "area": "Satellite"})
    assert res.status_code == 200
    assert res.json()["full_name"] == "Priya S"
    assert res.json()["area"] == "Satellite"


def test_refresh_rotates_and_old_token_is_rejected(client, make_user, login):
    make_user(Role.CUSTOMER)
    login(client, "customer@example.com")
    old_refresh = client.cookies["refresh_token"]

    res = client.post("/api/auth/refresh")
    assert res.status_code == 200
    assert client.cookies["refresh_token"] != old_refresh

    # Re-using the old refresh token fails, and ends every session of that user.
    _replace_cookie(client, "refresh_token", old_refresh)
    assert client.post("/api/auth/refresh").status_code == 401


def test_logout_revokes_refresh_and_clears_cookies(client, make_user, login):
    make_user(Role.CUSTOMER)
    login(client, "customer@example.com")
    refresh_token = client.cookies["refresh_token"]

    res = client.post("/api/auth/logout")
    assert res.status_code == 204
    assert "access_token" not in client.cookies and "refresh_token" not in client.cookies
    assert client.get("/api/auth/me").status_code == 401

    _replace_cookie(client, "refresh_token", refresh_token)
    assert client.post("/api/auth/refresh").status_code == 401


def test_tampered_access_token_rejected(client, make_user, login):
    make_user(Role.CUSTOMER)
    login(client, "customer@example.com")
    token = client.cookies["access_token"]
    _replace_cookie(client, "access_token", token[:-4] + "abcd")
    assert client.get("/api/auth/me").status_code == 401


def test_refresh_token_cannot_be_used_as_access_token(client, make_user, login):
    make_user(Role.CUSTOMER)
    login(client, "customer@example.com")
    _replace_cookie(client, "access_token", client.cookies["refresh_token"])
    assert client.get("/api/auth/me").status_code == 401

