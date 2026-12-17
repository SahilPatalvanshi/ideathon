# Quickstart: validate offer view insights

```powershell
cd backend
uv run alembic upgrade head
uv run python -m scripts.seed      # adds demo views from customer1..6
uv run pytest
```

| Step | Expected |
|---|---|
| Log in as `customer1@example.com` / `Customer@123`, open **Offers**, tap any offer | A panel shows the full offer with shop address, phone, Google Maps button and a note that the shop can see the view |
| Close and tap the same offer again | No extra view (10-minute rule) |
| Log in as `admin@example.com` / `Admin@123`, open **Offer insights** | Totals, every offer with views and viewers; the offer customer1 opened shows customer1 with email and phone |
| Search "Kapda", sort by viewers | Only that shop's offers, ordered by unique viewers |
| Log in as `shopkeeper5@example.com` / `Shop@123`, **Offers → Viewers** on an offer | Names and areas only, no email or phone |
| Shopkeeper **Insights** | "Offer views" and "Offer viewers" totals |

Quality gates: `npx tsc --noEmit`, `npm run lint`, `npm run build`.
