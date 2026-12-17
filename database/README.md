# Database scripts

Everything to do with creating the PostgreSQL database lives in this folder. All values come from the repo-root `.env` (see `../.env.example`). No password is written in these scripts.

| Script | What it does |
|---|---|
| `create-database.ps1` | Creates the app role and the main and test databases. Safe to run again. |
| `reset-database.ps1` | Drops both databases and creates them again, empty. Asks first unless you pass `-Force`. |
| `lib.ps1` | Shared helpers: reads `.env`, finds `psql.exe`, runs SQL. |

## Usage

From the repo root, in PowerShell:

```powershell
.\database\create-database.ps1
```

If scripts are blocked on your machine:

```powershell
powershell -ExecutionPolicy Bypass -File .\database\create-database.ps1
```

After creating or resetting, create the tables and dummy data:

```powershell
cd backend
uv run alembic upgrade head
uv run python -m scripts.seed
```

## Settings used from `.env`

| Key | Used for |
|---|---|
| `PG_HOST`, `PG_PORT` | Where PostgreSQL runs (default `localhost:5432`). |
| `PG_SUPERUSER`, `PG_SUPERUSER_PASSWORD` | Admin login used only to create the role and databases. |
| `APP_DB_USER`, `APP_DB_PASSWORD` | The app's own login. The backend connects with it. |
| `APP_DB_NAME` | Main database (default `shopdiscovery`). |
| `TEST_DB_NAME` | Database used by `pytest` (default `shopdiscovery_test`). |

## Safety

- The superuser password is passed to `psql` through the `PGPASSWORD` environment variable, never on the command line, and is cleared afterwards.
- Names and passwords are quoted as SQL identifiers and literals, so special characters can't break or inject SQL.
- The scripts stop if a value in `.env` is still `change-me`.
