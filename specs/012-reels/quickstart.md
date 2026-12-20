# Quickstart: Reels

```powershell
cd backend
uv sync                          # brings python-multipart and the bundled ffmpeg (imageio-ffmpeg)
uv run alembic upgrade head
uv run python -m scripts.seed    # also generates demo reel videos into backend/media (first run ~1 min)
uv run uvicorn app.main:app --reload --port 8000
```

Optional: `MEDIA_DIR=D:\ShopNearMedia` in the root `.env` stores videos elsewhere.

## Check it

1. `customer1@example.com` → **Reels**: swipe through demo reels, like, save, share, comment, report.
2. `shopkeeper1@example.com` → **Reels → New reel**: upload a phone video, attach an offer and products; it turns Live within a minute. Reply to / delete a comment. **Insights** shows the counts.
3. `admin@example.com` → **Reports**: hide the reported reel; it disappears from the customer feed.
4. `uv run pytest tests/test_reels.py`
