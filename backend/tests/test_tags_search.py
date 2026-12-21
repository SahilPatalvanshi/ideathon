"""Multilingual search tags and typo-tolerant search (spec 008)."""

import pytest
from fastapi.testclient import TestClient

from app.api.routes import my_shop
from app.catalog.tags import TagGeneratorError, clean_tags
from app.db import SessionLocal
from app.models import Role, User
from tests.test_my_shop import SATELLITE, _shop_body, cats  # noqa: F401  (fixture)

KURTI_TAGS = {
    "en": ["kurti", "cotton kurti", "ladies kurti"],
    "hi": ["कुर्ती", "सूती कुर्ती"],
    "gu": ["કુર્તી", "સુતરાઉ કુર્તી"],
    "hinglish": ["suti kurti", "kurtee", "curti"],
    "gujlish": ["sutrau kurti", "kurtie"],
}
HAIRCUT_TAGS = {"en": ["haircut"], "hi": ["बाल कटवाना"], "gu": ["વાળ કાપવા"],
                "hinglish": ["bal katwana", "haircoot"], "gujlish": ["val kapva"]}


def _client() -> TestClient:
    from app.main import app
    return TestClient(app)


@pytest.fixture
def keeper(make_user, login, cats):  # noqa: F811
    client = _client()
    make_user(Role.SHOPKEEPER, "keeper@example.com")
    login(client, "keeper@example.com")
    assert client.post("/api/shopkeeper/shop", json=_shop_body(cats, category_id=cats["fashion-footwear"])).status_code == 201
    return client


@pytest.fixture
def customer(make_user, login):
    client = _client()
    make_user(Role.CUSTOMER, "buyer@example.com")
    login(client, "buyer@example.com")
    return client


def _add(client, name, tags=None, **kw):
    body = {"name": name, "price": 499, **kw}
    if tags is not None:
        body["tags"] = tags
    res = client.post("/api/shopkeeper/catalog", json=body)
    assert res.status_code == 201, res.text
    return res.json()


def _names(res):
    assert res.status_code == 200, res.text
    data = res.json()
    return [i["name"] for i in (data["items"] if isinstance(data, dict) else data)]


# ---------- cleaning ----------

def test_clean_tags_keeps_right_script_and_drops_junk():
    raw = {
        "en": ["  Kurti ", "kurti", "x" * 41, 5],
        "hi": ["कुर्ती", "kurti", "કુર્તી"],
        "gu": "કુર્તી",
        "hinglish": ["Suti  Kurti"],
        "extra": ["nope"],
    }
    assert clean_tags(raw) == {"en": ["kurti"], "hi": ["कुर्ती"], "gu": ["કુર્તી"],
                               "hinglish": ["suti kurti"], "gujlish": []}
    assert clean_tags("not json") == {"en": [], "hi": [], "gu": [], "hinglish": [], "gujlish": []}


# ---------- US1: generate and save tags ----------

def test_generate_tags_uses_model_and_shop_category(keeper, monkeypatch):
    seen = {}

    def fake(name, category, description=None):
        seen.update(name=name, category=category, description=description)
        return clean_tags(KURTI_TAGS)

    monkeypatch.setattr(my_shop, "generate_tags", fake)
    res = keeper.post("/api/shopkeeper/catalog/generate-tags", json={"name": "Cotton kurti", "description": "Daily wear"})
    assert res.status_code == 200, res.text
    assert res.json()["tags"]["gujlish"] == ["sutrau kurti", "kurtie"]
    assert seen == {"name": "Cotton kurti", "category": "Fashion & Footwear", "description": "Daily wear"}


def test_generator_down_gives_503_but_saving_still_works(keeper, monkeypatch):
    def down(*_a, **_k):
        raise TagGeneratorError("connection refused")

    monkeypatch.setattr(my_shop, "generate_tags", down)
    res = keeper.post("/api/shopkeeper/catalog/generate-tags", json={"name": "Cotton kurti"})
    assert res.status_code == 503
    assert "type your own tags" in res.json()["detail"]
    item = _add(keeper, "Cotton kurti", {"hinglish": ["kurta"]})
    assert item["tags"]["hinglish"] == ["kurta"]


def test_generate_tags_needs_name_and_shopkeeper(keeper, customer):
    assert keeper.post("/api/shopkeeper/catalog/generate-tags", json={"name": "k"}).status_code == 422
    assert customer.post("/api/shopkeeper/catalog/generate-tags", json={"name": "Kurti"}).status_code == 403
    assert _client().post("/api/shopkeeper/catalog/generate-tags", json={"name": "Kurti"}).status_code == 401


def test_tags_round_trip_and_patch(keeper):
    item = _add(keeper, "Cotton kurti", {"en": ["Kurti", "kurti"], "hi": ["कुर्ती"]})
    assert item["tags"] == {"en": ["kurti"], "hi": ["कुर्ती"], "gu": [], "hinglish": [], "gujlish": []}
    res = keeper.patch(f"/api/shopkeeper/catalog/{item['id']}", json={"price": 599})
    assert res.json()["tags"]["hi"] == ["कुर्ती"]  # unchanged when not sent
    res = keeper.patch(f"/api/shopkeeper/catalog/{item['id']}", json={"tags": {"gujlish": ["kurti"]}})
    assert res.json()["tags"] == {"en": [], "hi": [], "gu": [], "hinglish": [], "gujlish": ["kurti"]}


def test_wrong_script_tag_is_rejected_with_location(keeper):
    res = keeper.post("/api/shopkeeper/catalog", json={"name": "Kurti", "price": 1, "tags": {"hi": ["कुर्ती", "kurti"]}})
    assert res.status_code == 422
    issue = res.json()["detail"][0]
    assert issue["loc"] == ["body", "tags", "hi", 1]
    assert "Devanagari" in issue["msg"]


def test_old_items_without_tags_have_all_keys(keeper):
    item = _add(keeper, "Plain shirt")
    assert item["tags"] == {"en": [], "hi": [], "gu": [], "hinglish": [], "gujlish": []}


# ---------- US3: shopkeeper searches own catalog ----------

def test_shopkeeper_catalog_search(keeper):
    _add(keeper, "Cotton kurti", KURTI_TAGS)
    _add(keeper, "Running shoes", {"hinglish": ["joote"]}, is_visible=False)
    _add(keeper, "Leather belt")
    assert _names(keeper.get("/api/shopkeeper/catalog?q=kurtee")) == ["Cotton kurti"]
    assert _names(keeper.get("/api/shopkeeper/catalog?q=joote")) == ["Running shoes"]  # hidden included
    assert _names(keeper.get("/api/shopkeeper/catalog?q=nothing-like-this")) == []
    assert len(_names(keeper.get("/api/shopkeeper/catalog"))) == 3


# ---------- US2: customer search ----------

@pytest.fixture
def stocked(keeper):
    _add(keeper, "Cotton kurti", KURTI_TAGS, description="Pure cotton, daily wear")
    _add(keeper, "Haircut", HAIRCUT_TAGS)
    _add(keeper, "Silk saree", {"hinglish": ["saari"]}, is_visible=False)
    return keeper


@pytest.mark.parametrize("q", ["kurtee", "KURTI", "कुर्ती", "કુર્તી", "sutrau kurti", "kurtii", "cotten kurti",
                               "कुरती", "pure cotton"])
def test_customer_finds_item_in_any_language_and_with_typos(stocked, customer, q):
    assert _names(customer.get("/api/customer/search/items", params={"q": q}))[0] == "Cotton kurti"


@pytest.mark.parametrize("q", ["haircoot", "बाल कटवाना", "val kapva"])
def test_customer_finds_service(stocked, customer, q):
    assert _names(customer.get("/api/customer/search/items", params={"q": q})) == ["Haircut"]


def test_unrelated_and_hidden_items_not_found(stocked, customer):
    assert _names(customer.get("/api/customer/search/items", params={"q": "jeans"})) == []
    assert _names(customer.get("/api/customer/search/items", params={"q": "saari"})) == []


def test_inactive_shop_owner_hides_items(stocked, customer):
    with SessionLocal() as db:
        db.query(User).filter(User.email == "keeper@example.com").update({"is_active": False})
        db.commit()
    assert _names(customer.get("/api/customer/search/items", params={"q": "kurti"})) == []


def test_result_shape_and_distance(stocked, customer):
    res = customer.get("/api/customer/search/items",
                       params={"q": "kurti", "latitude": SATELLITE["latitude"], "longitude": SATELLITE["longitude"] + 0.01})
    data = res.json()
    assert data["located"] is True and data["total"] == 1
    item = data["items"][0]
    assert item["shop"]["name"] == "Bopal Bike Care" and item["shop"]["area"] == "Bopal"
    assert item["price_label"] == "₹499" and item["kind"] == "product"
    assert 900 < item["distance_m"] < 1100
    far = customer.get("/api/customer/search/items",
                       params={"q": "kurti", "latitude": 23.2, "longitude": 72.5, "radius": 1000})
    assert far.json()["total"] == 0


def test_nearer_shop_first_for_equal_match(stocked, customer, make_user, login, cats):  # noqa: F811
    other = _client()
    make_user(Role.SHOPKEEPER, "near@example.com")
    login(other, "near@example.com")
    near = {"latitude": 23.0400, "longitude": 72.5300}
    assert other.post("/api/shopkeeper/shop", json=_shop_body(cats, name="Near Kurti House", **near)).status_code == 201
    _add(other, "Cotton kurti", KURTI_TAGS)
    res = customer.get("/api/customer/search/items", params={"q": "cotton kurti", **near})
    assert [i["shop"]["name"] for i in res.json()["items"]] == ["Near Kurti House", "Bopal Bike Care"]


def test_search_rules(customer, keeper):
    assert customer.get("/api/customer/search/items", params={"q": "k"}).status_code == 422
    assert customer.get("/api/customer/search/items", params={"q": "kurti", "latitude": 23}).status_code == 422
    assert keeper.get("/api/customer/search/items", params={"q": "kurti"}).status_code == 403


def test_query_with_extra_space_still_ranks_exact_item_first(keeper, customer):
    _add(keeper, "Hair colour")
    _add(keeper, "Men's haircut")
    assert _names(customer.get("/api/customer/search/items", params={"q": "hair cut"}))[0] == "Men's haircut"


def test_far_customer_still_finds_item_by_every_tag(keeper, customer):
    """A location only sorts results; it must not hide a match (bug: 10 km cut-off)."""
    item = _add(keeper, "Kids' school shoes", {
        "en": ["school shoes", "footwear"], "hinglish": ["school ke joote", "joote"],
        "gujlish": ["school na boot", "balko mate school na boot"], "hi": ["स्कूल के जूते", "जूते"],
        "gu": ["સ્કૂલના બૂટ", "બૂટ"],
    })
    far = {"latitude": 23.2, "longitude": 72.65}  # ~20 km from the shop
    for tag in [t for tags in item["tags"].values() for t in tags]:
        res = customer.get("/api/customer/search/items", params={"q": tag, **far})
        assert "Kids' school shoes" in _names(res), tag
        assert res.json()["items"][0]["distance_m"] > 15_000
