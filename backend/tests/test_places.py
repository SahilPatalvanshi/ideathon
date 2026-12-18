"""Area names for the Nearby map (spec 004 US6). The place service is faked; no network in tests."""

import pytest

from app import places
from app.models import Role

SATELLITE = {
    "lat": "23.0301", "lon": "72.5170", "name": "Satellite Road",
    "display_name": "Satellite Road, Satellite, Ahmedabad, Gujarat, India",
    "address": {"road": "Satellite Road", "suburb": "Satellite", "city": "Ahmedabad", "state": "Gujarat"},
}
ISKCON = {
    "lat": "23.0262", "lon": "72.5070", "name": "ISKCON Temple",
    "display_name": "ISKCON Temple, Satellite, Ahmedabad",
    "address": {"suburb": "Satellite", "city": "Ahmedabad"},
}


@pytest.fixture
def customer(make_user, login, client):
    make_user(Role.CUSTOMER, "priya@example.com")
    login(client, "priya@example.com")
    return client


@pytest.fixture
def fake_service(monkeypatch):
    calls: list[tuple[str, dict]] = []

    def fake(path, params):
        calls.append((path, params))
        if path == "reverse":
            return SATELLITE
        return [ISKCON, SATELLITE, {"lat": "x"}]

    monkeypatch.setattr(places, "_fetch", fake)
    return calls


def test_reverse_gives_area_and_city(customer, fake_service):
    res = customer.get("/api/customer/places/reverse", params={"latitude": 23.03012, "longitude": 72.51698})
    assert res.status_code == 200
    # The road name is left out; the customer's own point is kept.
    assert res.json() == {"label": "Satellite, Ahmedabad", "area": "Satellite", "city": "Ahmedabad",
                          "latitude": 23.03012, "longitude": 72.51698}
    path, params = fake_service[0]
    assert path == "reverse" and params["lat"] == "23.030" and params["lon"] == "72.517"  # rounded to ~100 m


def test_search_lists_named_places_without_duplicates(customer, fake_service):
    res = customer.get("/api/customer/places/search", params={"q": "  iskcon   temple "})
    assert res.status_code == 200
    labels = [p["label"] for p in res.json()]
    assert labels == ["ISKCON Temple, Satellite, Ahmedabad", "Satellite Road, Satellite, Ahmedabad"]
    assert fake_service[0][1]["q"] == "iskcon temple" and fake_service[0][1]["countrycodes"] == "in"


def test_service_down_is_503(customer, monkeypatch):
    def down(path, params):
        raise places.PlaceLookupError("timeout")

    monkeypatch.setattr(places, "_fetch", down)
    assert customer.get("/api/customer/places/search", params={"q": "satellite"}).status_code == 503
    assert customer.get("/api/customer/places/reverse", params={"latitude": 23, "longitude": 72}).status_code == 503


def test_nothing_found(customer, monkeypatch):
    monkeypatch.setattr(places, "_fetch", lambda path, params: {"error": "Unable to geocode"} if path == "reverse" else [])
    assert customer.get("/api/customer/places/reverse", params={"latitude": 0, "longitude": 0}).status_code == 404
    assert customer.get("/api/customer/places/search", params={"q": "zzzz"}).json() == []


def test_input_checks_and_roles(customer, fake_service, make_user, login, client):
    assert customer.get("/api/customer/places/search", params={"q": "a"}).status_code == 422
    assert customer.get("/api/customer/places/reverse", params={"latitude": 95, "longitude": 72}).status_code == 422
    from fastapi.testclient import TestClient

    keeper = TestClient(client.app)
    make_user(Role.SHOPKEEPER, "keeper@example.com")
    login(keeper, "keeper@example.com")
    assert keeper.get("/api/customer/places/search", params={"q": "satellite"}).status_code == 403
    assert TestClient(client.app).get("/api/customer/places/search", params={"q": "satellite"}).status_code == 401
    assert fake_service == []  # refused requests never reach the place service


def test_city_prefers_district_over_taluka(customer, monkeypatch):
    item = {"lat": "23.03", "lon": "72.515", "name": "", "address": {
        "suburb": "Ramdev nagar", "county": "Vejalpur Taluka", "state_district": "Ahmedabad", "state": "Gujarat"}}
    monkeypatch.setattr(places, "_fetch", lambda path, params: item)
    res = customer.get("/api/customer/places/reverse", params={"latitude": 23.03, "longitude": 72.515})
    assert res.json()["label"] == "Ramdev nagar, Ahmedabad"
