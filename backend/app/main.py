from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    admin,
    ai_settings,
    auth,
    chat,
    dashboards,
    images,
    insights,
    items,
    my_shop,
    offers,
    places,
    public,
    reels_admin,
    reels_customer,
    reels_media,
    reels_merchant,
    saved,
    search,
    shops,
    users,
)
from app.core.config import get_settings
from app.reels.processing import fail_stuck_reels


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    fail_stuck_reels()  # reels a restart interrupted can never finish processing
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Local Shop Discovery API",
        version="0.1.0",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url=None,
        lifespan=lifespan,
    )

    # The browser normally reaches the API through the Next.js /api rewrite (same origin).
    # CORS is only for calling the API directly from the frontend's origin, and from the
    # Expo app's web build (mobile/, `npm run web` on port 8081). The Expo app on a phone is
    # not a browser, so CORS doesn't apply to it.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_url, "http://localhost:8081", "http://127.0.0.1:8081"],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Content-Type"],
    )

    for router in (auth.router, admin.router, dashboards.router, offers.router, shops.router, places.router,
                   places.merchant_router, my_shop.router, reels_merchant.router, reels_customer.router,
                   reels_admin.router, reels_media.router, search.router, items.router, public.router, users.router,
                   my_shop.photos_router, my_shop.videos_router, images.router,
                   insights.router, saved.router, chat.router, ai_settings.router):
        app.include_router(router, prefix="/api")

    @app.get("/api/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
