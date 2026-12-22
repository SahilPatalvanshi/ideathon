"""The admin's choice of AI services (spec 014, FR-010 to FR-013). No test talks to an AI service."""

import json

import pytest

from app.chat import llm
from app.core.config import get_settings
from app.db import SessionLocal
from app.models import Role

URL = "/api/admin/ai-settings"


def body(*steps: tuple[str, bool, list[str]]) -> dict:
    return {"providers": [{"provider": p, "enabled": on, "models": m} for p, on, m in steps]}


GOOD = body(("ollama", True, ["qwen2.5:3b"]), ("groq", True, ["openai/gpt-oss-20b"]), ("gemini", False, ["g-1"]))


@pytest.fixture
def keys(monkeypatch):
    """Groq and Gemini keys and an Ollama address, as if they were in .env."""
    settings = get_settings().model_copy(update={"grok_api_key": "g", "gemini_api_key": "m",
                                                 "ollama_url": "http://localhost:11434/"})
    monkeypatch.setattr(llm, "get_settings", lambda: settings)
    monkeypatch.setattr("app.api.routes.ai_settings.get_settings", lambda: settings)
    llm.forget_pauses()
    yield settings
    llm.forget_pauses()


@pytest.fixture
def admin(make_user, login, client):
    make_user(Role.ADMIN, "admin@example.com")
    login(client, "admin@example.com")
    return client


@pytest.mark.parametrize("role", [Role.CUSTOMER, Role.SHOPKEEPER])
def test_only_admins(role, make_user, login, client):
    assert client.get(URL).status_code == 401
    make_user(role)
    login(client, f"{role.value}@example.com")
    assert client.get(URL).status_code == 403
    assert client.put(URL, json=GOOD).status_code == 403


def test_before_saving_the_env_order_is_shown(admin, keys):
    res = admin.get(URL).json()
    assert res["customised"] is False
    assert [(p["provider"], p["enabled"], p["ready"]) for p in res["providers"]] == [
        ("groq", True, True), ("gemini", True, True), ("ollama", False, True)]
    ollama = res["providers"][2]
    assert ollama["models"] == ["qwen2.5:3b"] and ollama["address"] == "http://localhost:11434/"
    assert all("key" not in k for p in res["providers"] for k in p)
    assert "g" not in json.dumps([p.get("address") for p in res["providers"][:2]])


def test_saving_changes_the_order_at_once(admin, keys):
    res = admin.put(URL, json=GOOD)
    assert res.status_code == 200
    out = res.json()
    assert out["customised"] is True and out["updated_by"] == "Test Admin"
    assert [p["provider"] for p in out["providers"]] == ["ollama", "groq", "gemini"]
    assert admin.get(URL).json() == out

    with SessionLocal() as db:
        found = llm.models(db)
    assert [(m.provider, m.name, m.url, m.key) for m in found] == [
        ("ollama", "qwen2.5:3b", "http://localhost:11434/v1/chat/completions", ""),
        ("groq", "openai/gpt-oss-20b", llm.GROQ_URL, "g"),
    ]
    assert found[0].timeout > found[1].timeout


def test_a_service_without_a_key_is_skipped(admin, keys, monkeypatch):
    monkeypatch.setattr(llm, "get_settings", lambda: keys.model_copy(update={"grok_api_key": ""}))
    admin.put(URL, json=body(("groq", True, ["a"]), ("gemini", True, ["b"]), ("ollama", False, ["c"])))
    with SessionLocal() as db:
        assert [m.name for m in llm.models(db)] == ["b"]


@pytest.mark.parametrize("bad", [
    body(("groq", True, ["a"]), ("gemini", True, ["b"])),  # Ollama missing
    body(("groq", True, ["a"]), ("groq", True, ["b"]), ("ollama", True, ["c"])),  # Groq twice
    body(("groq", False, ["a"]), ("gemini", False, ["b"]), ("ollama", False, ["c"])),  # all off
    body(("groq", True, []), ("gemini", True, ["b"]), ("ollama", False, ["c"])),  # no model
    body(("groq", True, ["a b"]), ("gemini", True, ["b"]), ("ollama", False, ["c"])),  # space in a name
    body(("groq", True, ["a", "a"]), ("gemini", True, ["b"]), ("ollama", False, ["c"])),
    body(("groq", True, list("abcdef")), ("gemini", True, ["b"]), ("ollama", False, ["c"])),  # more than 5
    body(("xai", True, ["a"]), ("gemini", True, ["b"]), ("ollama", False, ["c"])),
])
def test_bad_settings_are_refused(admin, keys, bad):
    assert admin.put(URL, json=bad).status_code == 422
    assert admin.get(URL).json()["customised"] is False


def test_saving_gives_paused_models_a_new_try(admin, keys):
    model = llm.Model("qwen2.5:3b", "http://localhost:11434/v1/chat/completions", "", "ollama")
    llm._pause(model, 600)
    admin.put(URL, json=GOOD)
    with SessionLocal() as db:
        assert "qwen2.5:3b" in [m.name for m in llm.ready_models(db)]


def test_ollama_gets_no_key_and_no_reasoning_setting(monkeypatch):
    sent = {}

    class Answer:
        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def read(self, *_):
            return b'{"choices": [{"message": {"role": "assistant", "content": "hi"}}]}'

    def fake_urlopen(request, timeout):
        sent.update(headers=dict(request.header_items()), body=json.loads(request.data), timeout=timeout)
        return Answer()

    monkeypatch.setattr(llm, "urlopen", fake_urlopen)
    model = llm.Model("qwen2.5:3b", "http://localhost:11434/v1/chat/completions", "", "ollama", 60)
    assert llm.complete(model, [{"role": "user", "content": "hi"}], None, 60)["content"] == "hi"
    assert "Authorization" not in sent["headers"] and "reasoning_effort" not in sent["body"]
    assert sent["timeout"] == 60
