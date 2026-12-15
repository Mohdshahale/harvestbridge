# HarvestBridge — Surplus Food Rescue & Redistribution Platform

A full-stack web application built with **FastAPI**, **SQLAlchemy**, **APScheduler**, **PostgreSQL**, and **React (Vite + Tailwind CSS + Leaflet)** connecting commercial kitchens (hotels & restaurants) with verified welfare operators (shelters & community kitchens).

## Core Capabilities

1. **Automated Closing-Time Prompts (`APScheduler`)**
   - Restaurants configure daily opening/closing times, local timezone offset, prompt lead time, and geo-coordinates.
   - `dispatch_closing_prompts` monitors closing schedules and generates automated closing reminders (`ClosingPromptNotification`) near end of service so kitchen managers can log unserved batches with minimal friction.
2. **Geospatial Discovery & Live Feed (`Leaflet` + Bounding-Box & Haversine)**
   - Verified welfare organizations browse an interactive Leaflet map and live surplus feed filtered by search radius (`km`), food category, dietary tags, and pickup deadline.
3. **Atomic Claiming & PIN Handoff Verification (`SELECT ... FOR UPDATE` + Partial Unique Index)**
   - Claiming a batch acquires a database row lock (`with_for_update` on PostgreSQL) and enforces a partial unique constraint on active/completed claims to eliminate race conditions.
   - Each claim generates a 6-digit `pickup_pin` verified by the restaurant at pickup to confirm transfer of custody.
4. **Lifecycle Expiry & Impact Tracking**
   - `expire_stale_listings` automatically expires unclaimed or uncollected batches once `safe_until` passes.
   - `/api/analytics/overview` aggregates meals rescued, kg of food waste diverted, estimated CO2e avoided, and partner leaderboards.

## Project Structure

- `backend/` — FastAPI REST API, SQLAlchemy ORM models, JWT RBAC auth, APScheduler jobs, demo seeder, and pytest test suite.
- `frontend/` — React + Vite SPA with Tailwind CSS, Axios API client, and interactive Leaflet map.
- `docker-compose.yml` — Full-stack orchestration with PostgreSQL 16, FastAPI, and Vite.

## Running Locally

### Option 1: Docker Compose (Recommended with PostgreSQL)

```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API & Swagger Docs: http://localhost:8000/docs

### Option 2: Local Dev (Python + Node.js)

**Backend** (defaults to local SQLite `foodrescue.db` if `DATABASE_URL` is unset, or set `DATABASE_URL` to PostgreSQL):

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend**:

```bash
cd frontend
npm install
npm run dev
```

## Running Backend Tests

```bash
cd backend
pytest -v
```

## Pre-Seeded Demo Accounts

When `AUTO_SEED_DEMO_DATA=true` (enabled by default on first run):
- **Restaurant Manager:** `kitchen@grandmeridian.demo` / `demo1234`
- **Welfare Operator:** `dispatch@hopekitchen.demo` / `demo1234`
