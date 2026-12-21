"""Make search tags for the demo catalog with the local tag model (spec 008).

Run after the seed, with Ollama running:  uv run python -m scripts.generate_demo_tags
It asks the model once per unique item name and writes scripts/demo_tags.json, which the seed
uses so demo search works on a computer without Ollama. Items already in the file are skipped,
so it can be stopped and run again. Add --apply to also write the tags to the database now.
"""

import json
import sys
import time
from pathlib import Path

from sqlalchemy import select

from app.catalog.tags import TagGeneratorError, generate_tags
from app.db import SessionLocal
from app.models import CatalogItem, Category, Shop

OUT = Path(__file__).with_name("demo_tags.json")


def load() -> dict[str, dict[str, list[str]]]:
    return json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}


def save(tags: dict[str, dict[str, list[str]]]) -> None:
    text = json.dumps(dict(sorted(tags.items())), ensure_ascii=False, indent=1)
    OUT.write_text(text + "\n", encoding="utf-8")


def main() -> None:
    done = load()
    with SessionLocal() as db:
        rows = db.execute(
            select(CatalogItem.name, Category.name)
            .join(Shop, Shop.id == CatalogItem.shop_id)
            .outerjoin(Category, Category.id == Shop.category_id)
            .distinct()
        ).all()
    todo = sorted({(name, category or "General") for name, category in rows if name not in done})
    print(f"{len(done)} items already tagged, {len(todo)} to go")
    for n, (name, category) in enumerate(todo, start=1):
        started = time.monotonic()
        try:
            done[name] = generate_tags(name, category)
        except TagGeneratorError as exc:
            print(f"[{n}/{len(todo)}] {name}: skipped ({exc})")
            continue
        save(done)
        print(f"[{n}/{len(todo)}] {name} ({category}): {time.monotonic() - started:.0f} s", flush=True)

    if "--apply" in sys.argv:
        with SessionLocal() as db:
            for item in db.scalars(select(CatalogItem)):
                if item.name in done:
                    item.tags = done[item.name]
            db.commit()
        print("Tags written to the database")


if __name__ == "__main__":
    main()
