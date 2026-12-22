"""The customers' AI chat assistant (spec 014). The AI itself is faked: no test talks to Groq or Gemini."""

import io
import json
from datetime import date, timedelta
from email.message import Message
from urllib.error import HTTPError

import pytest
from fastapi.testclient import TestClient

from app import places
from app.chat import agent, llm
from app.chat.tools import tool_specs
from app.core.config import get_settings
from app.db import SessionLocal
from app.main import app
from app.models import CatalogItem, Category, Chat, ChatMessage, Offer, Role, Save, Shop, ShopReview
from app.offers.types import OfferType

HERE = {"latitude": 23.0300, "longitude": 72.5100}
ASK = "/api/customer/chats/messages"
ONE = llm.Model("one", "https://ai.test/1", "k1")
TWO = llm.Model("two", "https://ai.test/2", "k2")


def call(name: str, /, **arguments) -> dict:
    """A model's message that asks for one tool."""
    return {"role": "assistant", "content": None, "reasoning": "…",
            "tool_calls": [{"id": "c1", "type": "function", "function": {"name": name, "arguments": json.dumps(arguments)}}]}


def say(text: str) -> dict:
    return {"role": "assistant", "content": text}


class FakeAI:
    """Plays back messages; each may be a function of the messages sent, or an exception."""

    def __init__(self):
        self.script: list = []
        self.sent: list[tuple[str, list[dict], list[dict] | None]] = []

    def complete(self, model, messages, tools, timeout):
        self.sent.append((model.name, [dict(m) for m in messages], tools))
        step = self.script.pop(0)
        if isinstance(step, Exception):
            raise step
        return step(messages) if callable(step) else step

    def tool_result(self, n: int = -1) -> dict:
        """What the last tool answered, as the model got it in request `n`."""
        return json.loads(self.sent[n][1][-1]["content"])


@pytest.fixture
def ai(monkeypatch):
    fake = FakeAI()
    monkeypatch.setattr(llm, "models", lambda db=None: [ONE, TWO])
    monkeypatch.setattr(llm, "complete", fake.complete)
    llm._pauses.clear()
    yield fake
    llm._pauses.clear()


@pytest.fixture
def world(make_user, login, client):
    owners = {k: make_user(Role.MERCHANT, f"{k}@example.com") for k in ("near", "far")}
    gone = make_user(Role.MERCHANT, "gone@example.com", is_active=False)
    customer = make_user(Role.CUSTOMER, "priya@example.com")
    make_user(Role.CUSTOMER, "other@example.com")
    today = date.today()
    with SessionLocal() as db:
        food = Category(name="Food & Restaurants", slug="food-restaurants", icon="utensils", kind="product")
        db.add(food)

        def shop(owner, name, lat):
            s = Shop(owner_id=owner.id, name=name, category=food, address="1 Road", area="Satellite",
                     latitude=lat, longitude=72.51, opening_hours="11 am to 10 pm")
            db.add(s)
            return s

        near = shop(owners["near"], "Thali Ghar", 23.0330)       # ~0.3 km
        far = shop(owners["far"], "Door Bhojan", 23.0750)        # ~5 km
        closed = shop(gone, "Closed Rasoi", 23.0301)
        db.flush()
        rows = {
            "mini": CatalogItem(shop_id=near.id, name="Mini thali", price=180, description="Dal, sabzi, 3 rotli"),
            "royal": CatalogItem(shop_id=near.id, name="Royal thali", price=350),
            "far": CatalogItem(shop_id=far.id, name="Kathiyawadi thali", price=150),
            "closed": CatalogItem(shop_id=closed.id, name="Closed thali", price=100),
            "hidden": CatalogItem(shop_id=near.id, name="Hidden thali", price=90, is_visible=False),
            "live": Offer(shop=near, offer_type=OfferType.PERCENTAGE, details={"percent": 20}, title="20% off thali",
                          start_date=today - timedelta(days=1), end_date=today + timedelta(days=5)),
            "ended": Offer(shop=near, offer_type=OfferType.PERCENTAGE, details={"percent": 70}, title="Old thali offer",
                           start_date=today - timedelta(days=9), end_date=today - timedelta(days=1)),
        }
        db.add_all(rows.values())
        db.commit()
        ids = {k: r.id for k, r in rows.items()} | {"near_shop": near.id, "far_shop": far.id}
    login(client, "priya@example.com")
    return {"client": client, "customer": customer.id, **ids}


# ---------- Who may use it ----------

@pytest.mark.parametrize("role", [Role.MERCHANT, Role.ADMIN])
def test_only_customers(role, ai, make_user, login, client):
    assert client.post(ASK, json={"text": "hi"}).status_code == 401
    make_user(role, "someone@example.com")
    login(client, "someone@example.com")
    assert client.post(ASK, json={"text": "hi"}).status_code == 403
    assert client.get("/api/customer/chats").status_code == 403
    assert client.get("/api/customer/chats/1").status_code == 403
    assert client.delete("/api/customer/chats/1").status_code == 403
    assert ai.sent == []


def test_other_customers_chats_are_not_found(ai, world, login):
    ai.script = [say("Hello")]
    chat_id = world["client"].post(ASK, json={"text": "hi"}).json()["chat"]["id"]
    other = TestClient(app)
    login(other, "other@example.com")
    assert other.get("/api/customer/chats").json() == []
    assert other.get(f"/api/customer/chats/{chat_id}").status_code == 404
    assert other.delete(f"/api/customer/chats/{chat_id}").status_code == 404
    assert other.post(ASK, json={"text": "hi", "chat_id": chat_id}).status_code == 404
    assert world["client"].get(f"/api/customer/chats/{chat_id}").status_code == 200


# ---------- Finding things ----------

def test_thali_under_200_within_3_km(ai, world):
    ai.script = [
        call("search_products", query="thali", max_price=200, within_km=3),
        say(f"Thali Ghar me **Mini thali** ₹180 me hai. [[item:{world['mini']}]]"),
    ]
    res = world["client"].post(ASK, json={"text": "veg thali under 200 within 3km", **HERE})
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["answer"]["text"] == "Thali Ghar me Mini thali ₹180 me hai."
    card = body["answer"]["cards"][0]
    assert (card["kind"], card["id"], card["label"], card["detail"]) == ("item", world["mini"], "₹180", "Thali Ghar · Satellite")
    assert 300 < card["distance_m"] < 400
    # Not the dear one, the far one, the hidden one or the closed shop's.
    assert [i["name"] for i in ai.tool_result()["items"]] == ["Mini thali"]
    assert "not_mentioned" not in ai.tool_result()["items"][0]
    assert body["chat"]["title"] == "veg thali under 200 within 3km"


def test_the_ai_never_gets_who_or_where_the_customer_is(ai, world):
    ai.script = [call("nearby_shops", within_km=3), say("Ok")]
    world["client"].post(ASK, json={"text": "shops near me", **HERE})
    sent = json.dumps(ai.sent, default=str)
    for private in ("priya@example.com", "Test Customer", "23.03", "72.51"):
        assert private not in sent


def test_words_are_tried_alone_when_nothing_matches_together(ai, world):
    ai.script = [call("search_products", query="zzqx thali", max_price=200), say("Ok")]
    world["client"].post(ASK, json={"text": "zzqx thali", **HERE})
    result = ai.tool_result()
    assert "only 'thali'" in result["note"]
    assert {i["name"] for i in result["items"]} == {"Mini thali", "Kathiyawadi thali"}


def test_distance_without_a_location_asks_for_it(ai, world):
    ai.script = [call("search_products", query="thali", within_km=3), say("Aap kahan ho?")]
    answer = world["client"].post(ASK, json={"text": "thali within 3km"}).json()["answer"]
    assert answer["ask_location"] is True
    assert "location is not known" in ai.tool_result()["error"]


def test_a_named_area_is_used_instead_of_the_location(ai, world, monkeypatch):
    asked = []

    def fake_search(text, limit=6):
        asked.append(text)
        return [places.Place("Satellite", "Satellite", "Ahmedabad", 23.03, 72.51)]

    monkeypatch.setattr(places, "search", fake_search)
    ai.script = [call("search_products", query="thali", within_km=3, near="Satellite"), say("Mil gaya: Mini thali")]
    answer = world["client"].post(ASK, json={"text": "thali near Satellite"}).json()["answer"]
    assert asked == ["Satellite, Ahmedabad"]
    assert answer["ask_location"] is False
    # The mark was forgotten, so the card comes from the name in the answer; the other full match joins it.
    assert [c["title"] for c in answer["cards"]] == ["Mini thali", "Royal thali"]


def test_offers_and_shops_are_live_and_active(ai, world):
    ai.script = [call("search_offers"), call("find_shop", name="thali ghr"), call("find_shop", name="closed rasoi"),
                 call("shop_details", shop_id=f"shop:{world['near_shop']}"), say("Ok")]
    world["client"].post(ASK, json={"text": "offers", **HERE})
    assert [o["title"] for o in ai.tool_result(1)["offers"]] == ["20% off thali"]
    assert [s["name"] for s in ai.tool_result(2)["shops"]] == ["Thali Ghar"]
    assert "Closed Rasoi" not in str(ai.tool_result(3))
    details = ai.tool_result(4)
    assert details["open"] == "11 am to 10 pm"
    assert {i["name"] for i in details["items"]} == {"Mini thali", "Royal thali"}


def test_every_described_tool_runs(ai, world):
    arguments = {
        "search_products": {"query": "thali", "max_price": "200", "category": None}, "search_offers": {"query": ""},
        "nearby_shops": {}, "find_shop": {"name": "thali"}, "shop_details": {"shop_id": f"shop:{world['near_shop']}"},
        "product_details": {"item_id": f"item:{world['mini']}"}, "offer_details": {"offer_id": f"offer:{world['live']}"}, "find_reels": {},
        "my_saved": {}, "set_saved": {"id": f"item:{world['mini']}", "saved": True},
    }
    names = [t["function"]["name"] for t in tool_specs(["food-restaurants"])]
    assert set(names) == set(arguments)
    calls = [{"id": n, "type": "function", "function": {"name": n, "arguments": json.dumps(arguments[n])}} for n in names]
    ai.script = [{"tool_calls": calls[i:i + 4]} for i in range(0, len(calls), 4)] + [say("Ok")]
    assert world["client"].post(ASK, json={"text": "everything", **HERE}).status_code == 201
    results = {m["tool_call_id"]: json.loads(m["content"]) for m in ai.sent[-1][1] if m["role"] == "tool"}
    assert set(results) == set(names)
    assert {n: r["error"] for n, r in results.items() if "error" in r} == {}


def test_bad_tool_calls_are_told_to_the_model(ai, world):
    broken = {"tool_calls": [{"id": "x", "type": "function", "function": {"name": "find_shop", "arguments": "{oops"}}]}
    ai.script = [call("delete_everything"), call("search_products", query="a"), broken,
                 call("shop_details", shop_id=f"item:{world['mini']}"), call("shop_details", shop_id=5), say("Sorry")]
    assert world["client"].post(ASK, json={"text": "x"}).json()["answer"]["text"] == "Sorry"
    assert "no tool called" in ai.tool_result(1)["error"]
    assert ai.tool_result(2)["error"].startswith("query")
    assert "JSON" in ai.tool_result(3)["error"]
    # A product's id is never taken for a shop's.
    assert "id of a shop, not of a item" in ai.tool_result(4)["error"]
    assert "exactly as a tool gave it" in ai.tool_result(5)["error"]


def test_words_a_shop_does_not_mention_are_pointed_out(ai, world):
    ai.script = [call("search_products", query="jain thali"), say(f"Yeh lo [[item:{world['mini']}]]")]
    body = world["client"].post(ASK, json={"text": "jain thali", **HERE}).json()
    # On the card as well, now and later, whatever the AI says.
    assert body["answer"]["cards"][0]["not_mentioned"] == ["jain"]
    saved = world["client"].get(f"/api/customer/chats/{body['chat']['id']}").json()
    assert saved["messages"][1]["cards"][0]["not_mentioned"] == ["jain"]
    assert {str(i.get("not_mentioned")) for i in ai.tool_result()["items"]} == {"['jain']"}


# ---------- Cards ----------

def test_ids_no_tool_returned_never_become_cards(ai, world):
    ai.script = [call("search_products", query="mini thali", max_price=200, within_km=1),
                 say(f"Dekho [[item:{world['mini']}]] [[item:{world['royal']}]] [[offer:{world['ended']}]] [[item:99999]]")]
    answer = world["client"].post(ASK, json={"text": "thali", **HERE}).json()["answer"]
    assert [c["id"] for c in answer["cards"]] == [world["mini"]]
    assert answer["text"] == "Dekho"


def test_old_chats_show_only_what_is_still_live(ai, world):
    ai.script = [call("search_offers"), say(f"Yeh lo [[offer:{world['live']}]]")]
    chat_id = world["client"].post(ASK, json={"text": "offers"}).json()["chat"]["id"]
    with SessionLocal() as db:
        db.get(Offer, world["live"]).end_date = date.today() - timedelta(days=1)
        db.commit()
    message = world["client"].get(f"/api/customer/chats/{chat_id}").json()["messages"][1]
    assert (message["cards"], message["gone"]) == ([], 1)


@pytest.mark.parametrize(("raw", "clean"), [
    ("**Haan**, yeh hai. [[item:1]] [[shop:2]]", "Haan, yeh hai."),
    ("## Offers\n\n\nEk hai 【offer:3】.", "Offers\nEk hai."),
    ("Price (approx) 200 [item:4]", "Price (approx) 200"),
])
def test_clean_text(raw, clean):
    assert agent.clean_text(raw) == clean


# ---------- Follow-ups and saving ----------

def test_follow_up_saves_a_card_from_before(ai, world):
    client = world["client"]
    ai.script = [call("search_products", query="thali", max_price=200),
                 say(f"Do mile [[item:{world['mini']}]] [[item:{world['far']}]]")]
    chat_id = client.post(ASK, json={"text": "thali", **HERE}).json()["chat"]["id"]

    ai.script = [call("set_saved", id=f"item:{world['far']}", saved=True), say("Save ho gaya")]
    res = client.post(ASK, json={"text": "save the second one", "chat_id": chat_id, **HERE})
    assert res.json()["chat"]["id"] == chat_id
    assert f"2. [[item:{world['far']}]] Kathiyawadi thali at Door Bhojan (shop:{world['far_shop']})" in ai.sent[-1][1][0]["content"]
    assert [m["role"] for m in ai.sent[-2][1]] == ["system", "user", "assistant", "user"]
    assert [i["name"] for i in client.get("/api/customer/saved").json()["items"]] == ["Kathiyawadi thali"]
    # The first answer now shows it as saved.
    first = client.get(f"/api/customer/chats/{chat_id}").json()["messages"][1]
    assert [c["is_saved"] for c in first["cards"]] == [False, True]

    ai.script = [call("set_saved", id=f"item:{world['far']}", saved=False), say("Hata diya")]
    client.post(ASK, json={"text": "remove it", "chat_id": chat_id})
    assert client.get("/api/customer/saved").json()["items"] == []


@pytest.mark.parametrize("what", ["mini", "closed", "hidden"])
def test_nothing_unseen_can_be_saved(what, ai, world):
    ai.script = [call("set_saved", id=f"item:{world[what]}", saved=True), say("Nahi hua")]
    world["client"].post(ASK, json={"text": "save it"})
    assert "Find it first" in ai.tool_result()["error"]
    with SessionLocal() as db:
        assert db.query(Save).count() == 0


# ---------- Several models, limits, storage ----------

def test_the_next_model_starts_afresh(ai, world):
    ai.script = [call("search_products", query="thali"), llm.ModelError("429"), say("Namaste")]
    assert world["client"].post(ASK, json={"text": "hi"}).json()["answer"]["text"] == "Namaste"
    assert [name for name, *_ in ai.sent] == ["one", "one", "two"]
    assert [m["role"] for m in ai.sent[2][1]] == ["system", "user"]


def test_only_known_fields_go_back_to_the_model(ai, world):
    ai.script = [call("my_saved"), say("Kuch nahi")]
    world["client"].post(ASK, json={"text": "my saves"})
    assert set(ai.sent[1][1][2]) == {"role", "content", "tool_calls"}


def test_a_model_that_only_calls_tools_must_answer_in_the_end(ai, world):
    ai.script = [call("my_saved")] * agent.MAX_ROUNDS + [say("Bas")]
    assert world["client"].post(ASK, json={"text": "x"}).json()["answer"]["text"] == "Bas"
    assert ai.sent[-1][2] is None and ai.sent[-2][2]


def test_nothing_is_stored_when_all_models_fail(ai, world):
    ai.script = [llm.ModelError("500"), say("  ")]  # an empty answer counts as a failure
    res = world["client"].post(ASK, json={"text": "hi"})
    assert res.status_code == 503 and "busy" in res.json()["detail"]
    with SessionLocal() as db:
        assert db.query(Chat).count() == db.query(ChatMessage).count() == 0


def test_without_a_key_it_says_so(world):
    assert llm.models() == []
    res = world["client"].post(ASK, json={"text": "hi"})
    assert res.status_code == 503 and "set up" in res.json()["detail"]


def test_model_order_and_keys(monkeypatch):
    settings = get_settings().model_copy(update={"grok_api_key": "g", "gemini_api_key": "m",
                                                 "groq_models": "a, b", "gemini_models": "c"})
    monkeypatch.setattr(llm, "get_settings", lambda: settings)
    assert [(m.name, m.key) for m in llm.models()] == [("a", "g"), ("b", "g"), ("c", "m")]
    assert "key" not in repr(llm.models()[0])


@pytest.mark.parametrize(("code", "retry_after", "ready"), [
    (429, "120", ["two"]), (503, None, ["two"]), (400, None, ["one", "two"]),
])
def test_a_busy_model_is_skipped_for_a_while(code, retry_after, ready, monkeypatch):
    headers = Message()
    if retry_after:
        headers["retry-after"] = retry_after

    def refuse(*_, **__):
        raise HTTPError(ONE.url, code, "no", headers, io.BytesIO(b"{}"))

    monkeypatch.setattr(llm, "models", lambda db=None: [ONE, TWO])
    monkeypatch.setattr(llm, "urlopen", refuse)
    llm._pauses.clear()
    try:
        with pytest.raises(llm.ModelError):
            llm.complete(ONE, [], None, 1)
        assert [m.name for m in llm.ready_models()] == ready
    finally:
        llm._pauses.clear()


def test_limits(ai, world, monkeypatch):
    client = world["client"]
    ai.script = [say("ok")] * 20
    codes = [client.post(ASK, json={"text": "hi"}).status_code for _ in range(9)]
    assert codes == [201] * 8 + [429]
    with SessionLocal() as db:  # an hour later the minute limit is over, the daily one is not
        for m in db.query(ChatMessage):
            m.created_at -= timedelta(hours=1)
        db.commit()
    monkeypatch.setattr("app.api.routes.chat.get_settings", lambda: get_settings().model_copy(update={"chat_daily_limit": 9}))
    assert client.post(ASK, json={"text": "hi"}).status_code == 201
    assert "today" in client.post(ASK, json={"text": "hi"}).json()["detail"]


@pytest.mark.parametrize("body", [{"text": "  "}, {"text": "x" * 501}, {"text": "hi", "latitude": 23}, {}])
def test_bad_messages(body, ai, world):
    assert world["client"].post(ASK, json=body).status_code == 422


def test_list_and_delete(ai, world):
    client = world["client"]
    ai.script = [say("1"), say("2"), say("3")]
    first = client.post(ASK, json={"text": "first"}).json()["chat"]["id"]
    second = client.post(ASK, json={"text": "second"}).json()["chat"]["id"]
    client.post(ASK, json={"text": "again", "chat_id": first})
    assert [c["title"] for c in client.get("/api/customer/chats").json()] == ["first", "second"]
    messages = client.get(f"/api/customer/chats/{first}").json()["messages"]
    assert [m["text"] for m in messages] == ["first", "1", "again", "3"]
    assert client.delete(f"/api/customer/chats/{first}").status_code == 204
    assert [c["id"] for c in client.get("/api/customer/chats").json()] == [second]
    with SessionLocal() as db:
        assert db.query(ChatMessage).count() == 2


@pytest.mark.parametrize(("text", "rule"), [
    ("Veg thali under 200", "English letters only"), ("आज के ऑफर", "Devanagari script."), ("સારી કુર્તી", "Gujarati script."),
])
def test_the_ai_is_told_which_script_to_answer_in(ai, world, text, rule):
    ai.script = [say("Ok")]
    assert world["client"].post(ASK, json={"text": text}).status_code == 201
    assert rule in ai.sent[-1][1][-1]["content"]


# ---------- Close by first, "See all" and ratings ----------

def _haircuts(world) -> dict[str, int]:
    """Six cheap men's haircuts and six dearer women's ones, all at the near shop."""
    with SessionLocal() as db:
        rows = [CatalogItem(shop_id=world["near_shop"], name=f"{who}'s haircut", price=price + n)
                for who, price in (("Men", 100), ("Women", 400)) for n in range(6)]
        db.add_all(rows)
        db.commit()
        return {f"{r.name} {r.price:.0f}": r.id for r in rows}


def test_womens_haircuts_are_not_crowded_out_by_cheaper_mens(ai, world):
    ids = _haircuts(world)
    marks = " ".join(f"[[item:{ids[f'''Women's haircut {400 + n}''']}]]" for n in range(6))
    ai.script = [call("search_products", query="women haircut", sort="price_low"), say(f"6 mile {marks}")]
    body = world["client"].post(ASK, json={"text": "all women haircut low to high", **HERE}).json()
    result = ai.tool_result()
    assert (result["total"], result["searched"]) == (6, "within 3 km of the customer")
    assert [i["name"] for i in result["items"]] == ["Women's haircut"] * 6
    assert len(body["answer"]["cards"]) == 5
    more = body["answer"]["more"]
    assert (more["kind"], more["total"], more["q"], more["radius"], more["sort"], more["exact"]) == (
        "items", 6, "women haircut", 3000, "price_low", True)
    assert more["latitude"] is None  # the customer's own location is never kept

    # The search page gives the same six with the button's filters.
    page = world["client"].get("/api/customer/search/items", params={
        "q": more["q"], "radius": 3000, "sort": "price_low", "exact": True, **HERE}).json()
    assert (page["total"], page["exact"]) == (6, True)
    # An old chat keeps the button, without a number that may be wrong by now.
    old = world["client"].get(f"/api/customer/chats/{body['chat']['id']}").json()["messages"][1]
    assert (old["more"]["q"], old["more"]["total"]) == ("women haircut", None)


def test_search_goes_further_out_only_when_needed(ai, world):
    ai.script = [call("search_products", query="thali"), call("search_products", query="thali", within_km=3),
                 call("search_products", query="thali", whole_city=True), call("search_products", query="kathiyawadi thali"),
                 say("Ok")]
    body = world["client"].post(ASK, json={"text": "thali", **HERE}).json()
    wide, near, city, far = (ai.tool_result(n) for n in range(1, 5))
    assert (wide["total"], wide["searched"]) == (3, "within 10 km of the customer")
    assert (near["total"], near["searched"]) == (2, "within 3 km of the customer")
    assert city["searched"] == "the whole city"
    # Similar ones close by don't hide the full match further away.
    assert [i["name"] for i in far["items"]] == ["Kathiyawadi thali"]
    assert body["answer"]["more"] is None  # no cards, no button


def test_without_a_location_everything_is_searched_and_it_is_asked_for(ai, world):
    first = _haircuts(world)["Women's haircut 400"]  # six fit, one more than the cards shown
    ai.script = [call("search_products", query="women haircut"), say(f"Yeh lo [[item:{first}]]")]
    answer = world["client"].post(ASK, json={"text": "women haircut"}).json()["answer"]
    assert ai.tool_result()["searched"] == "the whole city"
    assert answer["ask_location"] is True
    assert (answer["more"]["total"], answer["more"]["radius"]) == (6, None)


def test_see_all_near_a_named_area_keeps_that_area(ai, world, monkeypatch):
    monkeypatch.setattr(places, "search", lambda text, limit=6: [places.Place("Satellite", "Satellite", "Ahmedabad", 23.03, 72.51)])
    first = _haircuts(world)["Women's haircut 400"]
    ai.script = [call("search_products", query="women haircut", near="Satellite"), say(f"Yeh lo [[item:{first}]]")]
    more = world["client"].post(ASK, json={"text": "women haircut near Satellite"}).json()["answer"]["more"]
    assert (more["place"], more["latitude"], more["longitude"]) == ("Satellite", 23.03, 72.51)


def test_ratings_on_cards_and_in_the_order(ai, world, make_user):
    raters = [make_user(Role.CUSTOMER, f"rater{n}@example.com").id for n in range(6)]
    with SessionLocal() as db:
        # One 5 for the near shop; five 5s and a 4 for the far one, which counts for more.
        db.add(ShopReview(shop_id=world["near_shop"], user_id=raters[0], stars=5))
        db.add_all(ShopReview(shop_id=world["far_shop"], user_id=r, stars=4 if r == raters[0] else 5) for r in raters)
        db.commit()
    ai.script = [call("search_products", query="thali", sort="rating"), call("nearby_shops", sort="rating"), call("search_offers"),
                 say(f"Best: [[item:{world['far']}]] [[shop:{world['near_shop']}]] [[offer:{world['live']}]]")]
    cards = world["client"].post(ASK, json={"text": "best thali", **HERE}).json()["answer"]["cards"]
    assert [(i["name"], i["rating"]) for i in ai.tool_result(1)["items"]][0] == ("Kathiyawadi thali", 4.8)
    assert [s["rating"] for s in ai.tool_result(2)["shops"]] == [4.8, 5.0]
    assert ai.tool_result(3)["offers"][0]["rating"] == 5.0
    assert [(c["rating"], c["rating_count"]) for c in cards] == [(4.8, 6), (5.0, 1), (5.0, 1)]


def test_results_the_ai_forgot_to_mark_are_shown_too(ai, world):
    ids = _haircuts(world)
    ai.script = [call("search_products", query="women haircut", sort="price_low"),
                 say(f"6 mile, sabse sasta 400 [[item:{ids["Women's haircut 402"]}]]"),
                 call("search_products", query="womenn haircut"), say(f"Yeh lo [[item:{ids["Women's haircut 402"]}]]")]
    first = world["client"].post(ASK, json={"text": "all women haircut", **HERE}).json()["answer"]
    assert [c["label"] for c in first["cards"]] == [f"₹{n}" for n in range(400, 405)]
    # Only similar results: the AI's choice stands.
    second = world["client"].post(ASK, json={"text": "womenn haircut", **HERE}).json()["answer"]
    assert [c["id"] for c in second["cards"]] == [ids["Women's haircut 402"]]
