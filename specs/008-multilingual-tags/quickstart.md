# Quickstart: Multilingual tags and search

1. Ollama running with the model: `ollama list` shows `shop-tags-v2` (build it from `finetune/ollama/Modelfile` if not).
2. Optional `.env`: `OLLAMA_URL=http://localhost:11434`, `TAG_MODEL=shop-tags-v2` (these are the defaults).
3. `cd backend; uv run alembic upgrade head; uv run python -m scripts.seed`
4. Log in as `shopkeeper1@example.com` → Catalog → Add product → type "Cotton kurti" → **Generate tags**
   (~20-40 s) → remove one chip, add one → Save. Reopen: same tags.
5. Stop Ollama, tap Generate tags again: a friendly error; type a tag by hand and save: works.
6. Catalog page search box: type `kurtee` → only the kurti.
7. Log in as `customer1@example.com` → Search → `kurtee`, `कुर्ती`, `kurtii`, `haircoot` → items with shop and distance.
8. Regenerate demo tags after changing demo items: `uv run python -m scripts.generate_demo_tags` (needs Ollama; slow, skips items already done).
