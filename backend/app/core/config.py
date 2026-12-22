"""App settings, read from the single .env file at the repo root."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL

REPO_ROOT = Path(__file__).resolve().parents[3]
BACKEND_ROOT = REPO_ROOT / "backend"
ENV_FILE = REPO_ROOT / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    pg_host: str = "localhost"
    pg_port: int = 5432

    app_db_name: str
    app_db_user: str
    app_db_password: str
    test_db_name: str = "shopdiscovery_test"

    jwt_secret: str
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 7

    frontend_url: str = "http://localhost:3000"
    cookie_secure: bool = False

    # Place names for the Nearby map: OpenStreetMap's free Nominatim service (no key).
    geocoder_url: str = "https://nominatim.openstreetmap.org"
    geocoder_countries: str = "in"  # comma-separated ISO codes that search is limited to

    # Reel videos and covers (spec 006) are stored here on our own server, never in a cloud service.
    # Relative paths are relative to the backend folder.
    media_dir: Path = Path("media")

    # Search tags (spec 008): the fine-tuned model in a local Ollama. Only the Generate tags button
    # uses it; search never waits for it. The Next.js /api proxy gives up after 120 s.
    ollama_url: str = "http://localhost:11434"
    tag_model: str = "shop-tags-v2"
    tag_timeout_seconds: float = 90

    # The customers' AI chat assistant (spec 014). Models are tried in this order, Groq first.
    # The name in .env is GROK_API_KEY, but it holds a key of groq.com.
    grok_api_key: str = ""
    gemini_api_key: str = ""
    groq_models: str = "openai/gpt-oss-120b,openai/gpt-oss-20b,qwen/qwen3.8-27b"
    gemini_models: str = "gemini-3.5-flash-lite,gemini-3.1-flash-lite"
    # Ollama (at ollama_url) can answer too, once an admin turns it on (AI assistant page).
    ollama_chat_models: str = "qwen2.5:3b"
    chat_daily_limit: int = 60  # messages per customer

    def media_root(self) -> Path:
        root = self.media_dir if self.media_dir.is_absolute() else BACKEND_ROOT / self.media_dir
        return root.resolve()

    def database_url(self, *, test: bool = False) -> URL:
        # URL.create escapes special characters in the password safely.
        return URL.create(
            "postgresql+psycopg",
            username=self.app_db_user,
            password=self.app_db_password,
            host=self.pg_host,
            port=self.pg_port,
            database=self.test_db_name if test else self.app_db_name,
        )


@lru_cache
def get_settings() -> Settings:
    settings = Settings()  # type: ignore[call-arg]
    if settings.jwt_secret in {"", "change-me"}:
        raise RuntimeError("JWT_SECRET in .env is still 'change-me'. Set a long random value.")
    return settings
