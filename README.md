# DailyCab Full-Stack Architecture (Next.js + FastAPI + PostgreSQL)

This workspace includes:
1. **`frontend/`** — **Next.js 14 (App Router, TypeScript, Tailwind CSS)** web application for Passengers, Admins, Vendors, and Helpers.
2. **`backend/`** — **FastAPI + SQLAlchemy + PostgreSQL** REST API (`http://localhost:8000/api/v1`), ready to power both the Next.js web app and upcoming **Android** & **iOS** apps.
3. **`docker-compose.yml`** — One-command orchestration for PostgreSQL 16, FastAPI, and Next.js.
4. **`portal.html` / `portal.js` / `portal-store.js`** — Zero-install standalone browser preview (uses `localStorage` so you can also preview all flows directly in any browser without running Docker/Node).

---

## Quick Start with Docker Compose (Recommended)

```bash
docker compose up --build
```
- **Next.js Web App**: `http://localhost:3000`
- **FastAPI Interactive Docs (Swagger)**: `http://localhost:8000/docs`
- **PostgreSQL 16**: `localhost:5432` (`dailycab` / `dailycab_secret` / `dailycab_db`)

---

## Manual Local Setup (Without Docker)

### 1. PostgreSQL
Create the database and load `backend/app/db/schema.sql`:
```bash
psql -U postgres -c "CREATE USER dailycab WITH PASSWORD 'dailycab_secret';"
psql -U postgres -c "CREATE DATABASE dailycab_db OWNER dailycab;"
psql -U dailycab -d dailycab_db -f backend/app/db/schema.sql
```

### 2. FastAPI Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. Next.js Frontend
```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```
Visit `http://localhost:3000`.

---

## Super Admin Bootstrap (Option 1: `.env` / CLI)
Every public signup (`POST /api/v1/auth/register`) strictly creates a **Passenger** account using a **6-digit numeric PIN**. A single **Super Admin** (`superadmin`, configured via `SUPERADMIN_PIN` in `.env`) manages manual user creation, role assignments (`passenger`, `vendor`, `helper`, `admin`), and PIN resets/unlocks. Failed PIN attempts are locked out after **5 wrong tries** for **15 minutes** (`MAX_PIN_ATTEMPTS=5`, `PIN_LOCKOUT_MINUTES=15`).

```bash
cd backend
cp .env.example .env
python -m app.cli create-superadmin
```

## Demo Accounts (Unified Login — 6-Digit PIN, No Role Dropdown)
| Role | Mobile / Email | 6-Digit PIN |
| :--- | :--- | :--- |
| **Super Admin** | `9529657000` / `superadmin@dailycab.co.in` | `654321` |
| **Passenger** | `9876543210` / `passenger@dailycab.co.in` | `123456` |
| **Admin** | `9529657004` / `admin@dailycab.co.in` | `123456` |
| **Vendor** | `9123456780` / `vendor@dailycab.co.in` | `123456` |
| **Helper** | `9988776655` / `helper@dailycab.co.in` | `123456` |
