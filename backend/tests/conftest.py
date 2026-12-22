"""Test setup: every test runs against TEST_DB_NAME with fresh, empty tables."""

import os
import tempfile

from app.core.config import Settings, get_settings

# Point the app at the test database BEFORE app.db creates its engine.
os.environ["APP_DB_NAME"] = Settings().test_db_name  # type: ignore[call-arg]
# Reel videos made by tests go to a throwaway folder, never the real backend/media.
os.environ["MEDIA_DIR"] = tempfile.mkdtemp(prefix="shopnear-media-")
# Tests never talk to the real AI services (spec 014); test_chat.py fakes them.
os.environ["GROK_API_KEY"] = os.environ["GEMINI_API_KEY"] = ""
get_settings.cache_clear()

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app import models  # noqa: E402,F401
from app.core.security import hash_password  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Role, User  # noqa: E402

PASSWORD = "Passw0rd!"

assert engine.url.database == get_settings().test_db_name, "Tests must never touch the main database"


@pytest.fixture(scope="session", autouse=True)
def _schema():
    with engine.begin() as conn:  # the catalog search index needs pg_trgm (spec 008)
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS pg_trgm"))
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture(autouse=True)
def _clean_tables():
    yield
    tables = ", ".join(t.name for t in reversed(Base.metadata.sorted_tables))
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def make_user():
    def _make(role: Role, email: str | None = None, *, is_active: bool = True) -> User:
        with SessionLocal() as db:
            user = User(
                email=email or f"{role.value}@example.com",
                password_hash=hash_password(PASSWORD),
                full_name=f"Test {role.value.title()}",
                role=role,
                is_active=is_active,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            return user

    return _make


@pytest.fixture
def login():
    def _login(client: TestClient, email: str, password: str = PASSWORD):
        return client.post("/api/auth/login", json={"email": email, "password": password})

    return _login
