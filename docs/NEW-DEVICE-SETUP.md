# ShopNear: set up on a new Windows computer (from zero)

This guide starts from a fresh Windows 10/11 machine with nothing installed and ends with the app running at http://localhost:3000.
Every step is a command you can paste into **PowerShell**.

What you will install:

| Tool | Why | Version |
|---|---|---|
| Git | download the code | latest |
| PostgreSQL | the database | 17 |
| uv | installs Python 3.12 and the backend packages | latest |
| Node.js | runs the frontend (Next.js) | LTS (20 or newer) |

Time needed: about 20 to 30 minutes, mostly downloads.

> The PostgreSQL password `root` in this guide is only for a local development computer. Never use it on a server that others can reach.

---

## Step 1. Open PowerShell as administrator

1. Press the **Windows** key and type `powershell`.
2. Right-click **Windows PowerShell** and choose **Run as administrator**.

Check that `winget` (the Windows package installer) works:

```powershell
winget --version
```

If it says *not recognized*, install **App Installer** from the Microsoft Store, then open PowerShell again.

Allow PowerShell to run the project's scripts (only for your user):

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned -Force
```

---

## Step 2. Install Git, Node.js and uv

Run these one by one. Each opens an installer that finishes by itself.

```powershell
winget install -e --id Git.Git --accept-source-agreements --accept-package-agreements
```

```powershell
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
```

```powershell
winget install -e --id astral-sh.uv --accept-source-agreements --accept-package-agreements
```

---

## Step 3. Install PostgreSQL 17 with the password `root`

This installs PostgreSQL without any clicks. It creates the `postgres` superuser with the password `root`, uses port `5432`, and runs as a Windows service that starts with the computer.

```powershell
winget install -e --id PostgreSQL.PostgreSQL.17 --accept-source-agreements --accept-package-agreements --override "--mode unattended --unattendedmodeui minimal --superpassword root --serverport 5432"
```

Add the PostgreSQL tools (`psql`) to your PATH, so the `psql` command works in any terminal:

```powershell
$pgBin = "C:\Program Files\PostgreSQL\17\bin"
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($userPath -notlike "*$pgBin*") { [Environment]::SetEnvironmentVariable("Path", "$userPath;$pgBin", "User") }
```

**Now close PowerShell and open a new one** (a normal one is fine from here on). New programs only appear on the PATH in a new window.

---

## Step 4. Check that everything is installed

```powershell
git --version
```

```powershell
node --version
```

```powershell
npm --version
```

```powershell
uv --version
```

```powershell
psql --version
```

```powershell
Get-Service postgresql-x64-17
```

The last one should say **Running**. If it says Stopped:

```powershell
Start-Service postgresql-x64-17
```

Test the database login with the password `root`:

```powershell
$env:PGPASSWORD = "root"; psql -U postgres -h localhost -c "SELECT version();"; Remove-Item Env:PGPASSWORD
```

You should see a line starting with `PostgreSQL 17`.

---

## Step 5. Download the code

Pick a folder for your projects, for example `D:\Projects`:

```powershell
New-Item -ItemType Directory -Force D:\Projects | Out-Null; Set-Location D:\Projects
```

```powershell
git clone https://github.com/SahilPatalvanshi/ideathon.git
```

```powershell
Set-Location D:\Projects\ideathon
```

The newest work (shop setup, catalog, Ahmedabad data, new theme) is on the branch `005-shop-catalog-theme` until it is merged into `main`. To use it:

```powershell
git switch 005-shop-catalog-theme
```

Once it is merged, stay on `main` and run `git pull` instead.

---

## Step 6. Create the `.env` settings file

All settings live in one file, `.env`, at the repo root. It is never committed to Git.

Run this whole block from the repo root (`D:\Projects\ideathon`). It copies the template and fills in:

- the PostgreSQL password `root`,
- a random password for the app's own database user,
- a random `JWT_SECRET` for logins.

```powershell
function New-Secret([int]$bytes) {
    $b = New-Object byte[] $bytes
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
    ([Convert]::ToBase64String($b)).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}
Copy-Item .env.example .env
(Get-Content .env) `
    -replace '^PG_SUPERUSER_PASSWORD=.*', 'PG_SUPERUSER_PASSWORD=root' `
    -replace '^APP_DB_PASSWORD=.*', "APP_DB_PASSWORD=$(New-Secret 18)" `
    -replace '^JWT_SECRET=.*', "JWT_SECRET=$(New-Secret 48)" |
    Set-Content .env -Encoding ascii
Select-String -Path .env -Pattern '=change-me'
```

The last line prints nothing when every value was filled in.

To look at or change the file yourself:

```powershell
notepad .env
```

| Key | Value |
|---|---|
| `PG_SUPERUSER` / `PG_SUPERUSER_PASSWORD` | `postgres` / `root`. Only used to create the app database. |
| `APP_DB_NAME` | `shopdiscovery` (main database) |
| `TEST_DB_NAME` | `shopdiscovery_test` (used by the tests) |
| `APP_DB_USER` / `APP_DB_PASSWORD` | the app's own database login, created in the next step |
| `JWT_SECRET` | random text that signs login tokens. Backend and frontend both read it. |

---

## Step 7. Create the database

From the repo root:

```powershell
.\database\create-database.ps1
```

It connects as `postgres` / `root` and creates:

- the login `shopdiscovery_app`,
- the database `shopdiscovery`,
- the database `shopdiscovery_test`.

It is safe to run again. If Windows still blocks the script:

```powershell
powershell -ExecutionPolicy Bypass -File .\database\create-database.ps1
```

---

## Step 8. Set up the backend (FastAPI)

```powershell
Set-Location D:\Projects\ideathon\backend
```

Install Python 3.12 and every backend package into `backend\.venv` (uv downloads Python itself):

```powershell
uv sync
```

Create all the tables:

```powershell
uv run alembic upgrade head
```

Add the demo data (admin, 80 Ahmedabad shops with products and services, offers, reels, 6 customers):

```powershell
uv run python -m scripts.seed
```

Start the API:

```powershell
uv run uvicorn app.main:app --reload --port 8000
```

Leave this window open. Check http://localhost:8000/api/health in a browser: it should answer `{"status":"ok"}`. The API docs are at http://localhost:8000/api/docs.

---

## Step 9. Set up the frontend (Next.js)

Open a **second** PowerShell window:

```powershell
Set-Location D:\Projects\ideathon\frontend
```

Install the packages exactly as locked in `package-lock.json`:

```powershell
npm ci
```

Start the app:

```powershell
npm run dev
```

Open http://localhost:3000.

---

## Step 10. Log in

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@123` |
| Shopkeeper | `shopkeeper1@example.com` … `shopkeeper80@example.com` | `Shop@123` |
| Customer | `customer1@example.com` … `customer6@example.com` | `Customer@123` |

The login page also has **Admin / Shopkeeper / Customer** demo buttons that fill these in.
All shops, people, phone numbers and Instagram handles are invented; only the Ahmedabad area names are real.

---

## Every day after the first setup

Two windows, from the repo root:

```powershell
Set-Location D:\Projects\ideathon\backend; uv run uvicorn app.main:app --reload --port 8000
```

```powershell
Set-Location D:\Projects\ideathon\frontend; npm run dev
```

PostgreSQL starts with Windows, so nothing to do for it.

After pulling new code (`git pull`), also run these once, because new code can add packages or tables:

```powershell
Set-Location D:\Projects\ideathon\backend; uv sync; uv run alembic upgrade head
```

```powershell
Set-Location D:\Projects\ideathon\frontend; npm ci
```

---

## Open it from a phone on the same Wi-Fi (optional)

Instead of `npm run dev`, run:

```powershell
npm run dev:lan
```

Find this computer's address with `ipconfig` (**Wireless LAN adapter Wi-Fi → IPv4 Address**, for example `192.168.1.21`) and open `http://192.168.1.21:3000` on the phone. Allow **Node.js** when Windows Firewall asks.
On the LAN address the browser does not share GPS location; use **Change** on the Nearby page to pick an area. More detail: [SETUP.md, section 5](SETUP.md#5-run-the-frontend-nextjs).

---

## Run the checks (optional)

Backend tests (they use the separate `shopdiscovery_test` database):

```powershell
Set-Location D:\Projects\ideathon\backend; uv run pytest
```

Frontend type check, lint and production build:

```powershell
Set-Location D:\Projects\ideathon\frontend; npx tsc --noEmit; npm run lint; npm run build
```

---

## Start again with an empty database

```powershell
Set-Location D:\Projects\ideathon; .\database\reset-database.ps1
```

It asks you to type `yes`. Then create the tables and demo data again:

```powershell
Set-Location D:\Projects\ideathon\backend; uv run alembic upgrade head; uv run python -m scripts.seed
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `winget` is not recognized | Install **App Installer** from the Microsoft Store, open a new PowerShell. |
| `git`, `node`, `uv` or `psql` is not recognized | Close every PowerShell window and open a new one. For `psql`, repeat the PATH block in step 3. |
| PostgreSQL was already installed earlier with another password | Use that password in `.env` as `PG_SUPERUSER_PASSWORD`, or change it to `root`: `psql -U postgres -h localhost -c "ALTER USER postgres PASSWORD 'root';"` (it asks for the old password). |
| `password authentication failed for user "postgres"` | `PG_SUPERUSER_PASSWORD` in `.env` does not match. See the row above. |
| `'X' in .env is still 'change-me'` | Step 6 was skipped or failed. Run it again. |
| "running scripts is disabled on this system" | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned -Force`, or use the `-ExecutionPolicy Bypass` command in step 7. |
| `Get-Service postgresql-x64-17` says Stopped | `Start-Service postgresql-x64-17` (in an administrator PowerShell). |
| Port 5432, 8000 or 3000 is already in use | Find the program: `Get-NetTCPConnection -LocalPort 3000 -State Listen | Select-Object OwningProcess`, then close it. |
| Login page says "The server is not responding" | The backend (step 8) is not running. |
| Logged in, but sent back to `/login` every time | `JWT_SECRET` changed. Restart both the backend and the frontend. |
| `npm ci` fails | Delete `frontend\node_modules` and run `npm ci` again. Check `node --version` is 20 or newer. |
| `alembic upgrade head` fails with "role/database does not exist" | Step 7 did not run or failed. Run `.\database\create-database.ps1` again and read its output. |
| The map is blank | The map tiles come from the internet (OpenFreeMap). Check the internet connection. |

For how login and roles work, the project layout and the API list, see [SETUP.md](SETUP.md).
