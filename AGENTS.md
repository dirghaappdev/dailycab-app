# DailyCab App — Project Knowledge Transfer & Agent Guide

> **Mandatory Agent Maintenance Rule**: Whenever any coding agent (OpenCode, Antigravity, Cursor, Claude Code, etc.) changes routes, authentication/PIN rules, database schemas, environment variables, or build/deployment steps, it **must update this `AGENTS.md` file in the same change** before completing the task. Only document file paths, symbols, tables, and commands verified directly in the repository.

---

## 1. Project Overview

**DailyCab** (`dailycab-app`) is a full-stack intercity ride & cab operations platform supporting **Passenger**, **Admin**, **Vendor**, **Helper**, and **Super Admin** roles:
- **`frontend/`**: **Next.js 14 (`next` 14.2.15, React 18, TypeScript, Tailwind CSS)** web application with public routes `/`, `/dashboard`, `/privacy-policy`, `/terms`, `/about`, and `/policies/[slug]` (`privacy`, `terms`, `about`) powered by shared `frontend/src/lib/legalContent.ts` and `frontend/src/components/PolicyDocumentView.tsx`.
- **`backend/`**: **FastAPI + SQLAlchemy + PostgreSQL** REST API (`http://localhost:8000/api/v1`) powering the Next.js frontend and mobile clients, with schema in `backend/app/db/schema.sql`, CLI in `backend/app/cli.py`, and API modules in `backend/app/api/` (including `GET /api/v1/config/app-config` splash version-check API for soft/force updates and `PUT /api/v1/config/rules` with Super Admin-only version policy and configurable `rejection_reasons`).
- **`supabase/`**: Supabase schema (`supabase/schema.sql`, including `public.dailycab_get_app_config` RPC and `backend_config.rejection_reasons` / version columns) and Edge Functions (`supabase/functions/`), alongside `supabase-config.js`, `firebase-config.js`, and `firestore.rules`.
- **`portal.html` / `portal.js` / `portal-store.js`**: Standalone zero-install portal (`?v=opt1_49`) with Super Admin-only live database management (dynamically mounted in `#superadmin-db-slot` as `[data-cloud-status-btn]` only when `isSuperAdminUser()` is true and removed from DOM for all other users; `openFirebaseSetupModal` / `handleConnectSupabase` / `handleConnectFirebase` / `handleDisconnectFirebaseOverride` / `handleResetDemo` gated by `requireSuperAdminDbAccess()`), Settings → **Share App** direct share intent (`triggerShareAppIntent()` invoking native/Web Share Sheet with Super Admin-controlled `shareAppTitle`, `shareAppUrl`, and `shareAppMessage` from `Rules & Rates → Share App Content`, persisted in `backend_config` and mirrored in `SettingsPanel.tsx` / `AdminRulesSection.tsx`), Forgot PIN OTP recovery (`dailycab_request_forgot_pin_otp` + `dailycab_verify_phone_otp` + `dailycab_reset_pin_with_otp`), dual integer `force_update_version_code` & `soft_update_version_code` Splash Config API checks restricted strictly to native Android (APK) & iOS (IPA) apps (`client <= forceCode` → button-only Force `Update` Store redirect; else `client <= softCode` → button-only Soft `OK` dialog; web skips update prompts cleanly and `fetchAppConfig` syncs live Supabase `backend_config` into local cache via `sb.config`), required rejection reason selection, vertical-row Rules & Rates menu opening separate internal pages (`Booking Rules`, `Parcel Rules`, `Rejection Reasons`, `Parcel Rates`, `Pickup & Drop Points`, `App Version`, `Share App Content`; mirrored in `AdminRulesSection`) with required-field Add / Edit / Delete per item, multi-city via + pickup/drop spot ride builder (`pickup_spots` / `drop_spots`), dedicated Notifications screen with `Unread` / `Read` filters, inline `Mark read`, and direct click-to-navigate + mark-as-read (`handleNotificationClick` / `markNotificationReadLocallyAndPersist` / `openNotificationTargetScreen` updating `header-notif-badge` without an intermediate detail dialog; mirrored in `NotificationsPanel.tsx`) + targeted user offers (`dailycab_send_offer_notification` / `POST /api/v1/notifications/send-offer`), and Supabase/localStorage sync.
- **`docker-compose.yml`**: One-command local orchestration for PostgreSQL 16 (`dailycab_db`), FastAPI, and Next.js.

---

## 2. Authentication & Roles (`backend/` + `README.md`)

- **Unified 6-Digit PIN Login** (no role dropdown on login):
  - Mobile-first proceed flow: existing numbers go to 6-digit PIN login (with **Forgot PIN?** OTP reset flow via `POST /api/v1/auth/send-otp` `{ purpose: 'forgot_pin' }` → `POST /api/v1/auth/verify-otp` → `POST /api/v1/auth/reset-pin-with-otp`); new numbers go to mobile OTP verification before **Passenger** sign-up (`POST /api/v1/auth/register`).
  - Lockout policy: `MAX_PIN_ATTEMPTS=5`, `PIN_LOCKOUT_MINUTES=15`.
  - **Super Admin bootstrap**: Configured via `SUPERADMIN_PIN` in `backend/.env` and created with `python -m app.cli create-superadmin`. Super Admin handles manual user creation, role assignment (`passenger`, `vendor`, `helper`, `admin`), and PIN resets/unlocks.
  - Demo accounts documented in `README.md` (`8087998486` PIN `654321` for Super Admin; `9876543210` / `9529657004` / `9123456780` / `9988776655` with PIN `123456` for Passenger/Admin/Vendor/Helper).

---

## 3. Development & Run Commands

### Docker Compose
```bash
docker compose up --build
```
- Web App: `http://localhost:3000`
- FastAPI Swagger UI: `http://localhost:8000/docs`
- PostgreSQL 16: `localhost:5432` (`dailycab` / `dailycab_db`)

### Manual Local Setup
- **Database**: `psql -U dailycab -d dailycab_db -f backend/app/db/schema.sql`
- **Backend (`backend/`)**: `uvicorn app.main:app --reload --port 8000`
- **Frontend (`frontend/`)**:
  ```bash
  cd frontend
  cp .env.local.example .env.local
  npm install
  npm run dev     # Next.js dev server (port 3000)
  npm run build   # Production Next.js build (non-static next.config.mjs)
  ```

---

## 4. How to Keep `AGENTS.md` Updated

1. Update this file whenever you modify routes (`frontend/src/app/`), FastAPI endpoints (`backend/app/api/`), PIN/auth/lockout rules, `supabase/` or `backend/app/db/schema.sql`, env vars, or standalone portal files (`portal.html` / `portal.js`).
2. Keep documented demo credentials, URLs, and startup commands accurate before committing or handing off to another coding agent.
