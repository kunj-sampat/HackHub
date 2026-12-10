<div align="center">

# HackHub

**Unified Live Hackathon Index & Builder Workspace**

Aggregating real-time hackathons across **Unstop, Devfolio, Devnovate (India)** and **Devpost, MLH (Global)** with an automated 5-hour sync engine, side-by-side comparison, and one-click calendar exports.

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.18-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![SQLite](https://img.shields.io/badge/SQLite-WAL%20Mode-003B57?style=flat-square&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![JWT Auth](https://img.shields.io/badge/Auth-JWT%20%2B%20bcrypt-2563EB?style=flat-square)](https://jwt.io/)
[![Sync](https://img.shields.io/badge/Auto--Sync-Every%205h-16A34A?style=flat-square)](#architecture--data-flow)

[Overview](#overview) · [Architecture](#architecture--data-flow) · [Engineering Decisions](#engineering-decisions) · [Features](#core-features) · [Quick Start](#quick-start) · [API](#api-reference) · [Roadmap](#roadmap)

</div>

---

## Overview

Developers looking for hackathons constantly jump between regional Indian portals and international challenge platforms—missing deadlines, duplicating searches, and manually tracking team submissions in spreadsheets.

**HackHub** solves this by indexing **5 major hackathon platforms** into a single normalized schema, refreshing every **5 hours** in the background, and giving builders practical tools to filter, compare, schedule, and track events from discovery to certificate archive.

| Region | Platform | Coverage | Ingestion Strategy |
| --- | --- | --- | --- |
| **India** | **Unstop** | Campus, corporate & national hackathons | Public search JSON API (open + upcoming) |
| **India** | **Devfolio** | Builder, Web3 & AI product sprints | Search API (`application_open` + `upcoming`) |
| **India** | **Devnovate** | Student & developer community events | Public REST events feed |
| **Global + India** | **Devpost** | International & partner-sponsored challenges | Public paginated hackathons JSON API |
| **Global + India** | **MLH** | Official 2027 season events (NA, EU & India) | Official `.md` season schedule + HTML media parser |

---

## Architecture & Data Flow

```mermaid
flowchart LR
  subgraph Sources["5 Upstream Platforms"]
    U["Unstop (IN)"]
    DF["Devfolio (IN)"]
    DN["Devnovate (IN)"]
    DP["Devpost (Global)"]
    MLH["MLH (Global)"]
  end

  subgraph Engine["Ingestion & Sync Service (services/aggregator.js)"]
    F["Parallel Fetchers<br/>(Promise.allSettled + 15s timeout)"]
    N["Schema Normalizer<br/>(Dates, Mode, Prizes, Categories)"]
    S["5-Hour Scheduler<br/>+ Cooldown-Protected Manual Sync"]
  end

  subgraph Storage["Persistence (SQLite WAL)"]
    DB[("hackhub.db<br/>hackathons · sync_logs · users<br/>applications · bookmarks · certificates")]
  end

  subgraph App["Express Server + Web Client (Single Service)"]
    API["REST API (/api/*)<br/>JWT Auth · Multer · PDFKit"]
    UI["Frontend Workspace<br/>Explore · Compare · Calendar · Dashboard"]
    ICS["Client Exports<br/>Google Calendar + RFC 5545 .ics"]
  end

  U & DF & DN & DP & MLH --> F --> N --> DB
  S --> F
  DB <--> API <--> UI
  UI --> ICS
```

---

## Engineering Decisions

Key architectural trade-offs made to keep the system resilient, fast, and easy to deploy:

- **Fault-Tolerant Aggregation (`Promise.allSettled` + Timeouts):** Each upstream source runs in parallel with a `15s` `AbortSignal.timeout`. If one external site experiences downtime or rate limiting, the remaining sources still commit cleanly and the sync status is recorded as `partial` in `sync_logs`.
- **Idempotent Upserts & Automatic Expiration:** Listings use a composite `UNIQUE(source_platform, external_id)` constraint so 5-hour refreshes update registration counts and deadlines in place without creating duplicates, while past events are automatically marked `closed`.
- **Zero-OAuth Calendar Integration:** Instead of requiring Google OAuth tokens or extra API quotas, HackHub generates pre-filled Google Calendar template URLs and RFC 5545 `.ics` files (with a 1-day-before `VALARM` deadline reminder) directly in the browser.
- **Cross-Origin Media Resilience:** Upstream assets that enforce `Cross-Origin-Resource-Policy: same-origin` (blocking localhost/third-party embedding) are detected during normalization and mapped to domain-matched fallback imagery to guarantee zero broken thumbnails.
- **Single-Process Serving:** Express serves both `/api/*` endpoints and static frontend assets from one process, eliminating CORS friction in development and simplifying single-container/single-service deployment.

---

## Core Features

### Discovery, Filtering & Comparison
- **Live Index Monitor:** Real-time dashboard widget displaying active event totals, India vs. Global split, per-platform live counts, last sync timestamp, and a manual refresh trigger (60s cooldown).
- **Multi-Faceted Filtering:** Filter across **Region**, **Source Platform**, **Track** (AI/ML, Web3, FinTech, HealthTech, EdTech, Climate, Gaming, CyberSec, IoT, Social Impact), **Format** (Online, In-Person, Hybrid), and **Status** (`open`, `closing-soon`, `upcoming`).
- **Practical Quick Filters:** Combinable boolean toggles for **Free Only** (`is_free = 1`), **Cash Prizes** (monetary `₹` / `$` / cash awards), and **Solo Friendly** (`team_min <= 1`).
- **Side-by-Side Compare Tray:** Pin up to **3 hackathons** across paginated results into a persistent floating tray (`sessionStorage`) and compare platform, deadlines, dates, prize pool, entry fee, team size, location, and registration counts in a single matrix.

### Scheduling & Builder Workspace
- **One-Click Google Calendar & `.ics` Export:** Available on every hackathon card, event dossier, comparison table, and calendar day drawer.
- **Unified Monthly Calendar:** Interactive calendar tracking both event start dates and registration deadlines across all 5 sources, with region switching and a day-detail panel.
- **Builder Dashboard:** JWT-authenticated workspace (`bcryptjs` + 7-day tokens) for saving bookmarks, tracking application stages (`applied` → `submitted` → `completed`), uploading certificate images/PDFs (`multer`), and exporting a formatted **PDF Activity Report** (`pdfkit`).
- **Dual Theme System:** Defaults to **Royal Obsidian Dark Mode** with a one-click toggle to **Warm Cream & Peach Light Mode** using pure inline SVG icons.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Runtime & Server** | Node.js (v18+), Express `4.18`, CORS, `dotenv` |
| **Database** | SQLite (`sqlite3`) with WAL journaling & foreign-key constraints |
| **Auth & Security** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `express-validator` |
| **Files & Reports** | `multer` (certificate uploads up to 10 MB), `pdfkit` (PDF activity reports) |
| **Frontend** | Vanilla HTML5, CSS3 (custom token system, dark/light themes), ES6+ JavaScript, inline SVGs |

---

## Quick Start

### Prerequisites
- **Node.js `>= 18.0`** (uses built-in `fetch` and `AbortSignal.timeout`)
- **npm**

### 1. Clone & Install
```bash
git clone https://github.com/kunj-sampat/HackHub.git
cd HackHub/hackhub-backend
npm install
```

### 2. Configure Environment
Create `hackhub-backend/.env` (or verify existing values):
```env
PORT=3001
JWT_SECRET=replace_with_a_strong_random_secret
NODE_ENV=development
# Optional: Add your Neon PostgreSQL URL to use Neon instead of local SQLite
# DATABASE_URL=postgresql://user:password@ep-example.region.aws.neon.tech/neondb?sslmode=require
```

### 3. Run the Application
```bash
npm start
```
Open **`http://localhost:3001`**. On startup, the server initializes `hackhub.db`, seeds the demo builder account, runs an initial 5-source sync if cached data is older than 5 hours, and schedules automatic refreshes every 5 hours.

**Demo Builder Credentials:**
- **Email:** `participant@hackhub.com`
- **Password:** `participant123`

---

## API Reference

<details>
<summary><strong>Click to expand all REST endpoints</strong></summary>

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health & version check |
| `GET` | `/api/hackathons` | Public | Query hackathons (`search`, `region`, `source`, `category`, `mode`, `status`, `free`, `cash`, `solo`, `ids`, `sort`, `page`, `limit`) |
| `GET` | `/api/hackathons/stats` | Public | Live active totals, India/Global split & registration sum |
| `GET` | `/api/hackathons/sync-status` | Public | Last sync status, timestamp, 5h interval & per-source counts |
| `POST` | `/api/hackathons/sync` | Public | Trigger manual 5-source refresh (60s cooldown) |
| `GET` | `/api/hackathons/:id` | Public | Single hackathon detail by `id` or `slug` |
| `POST` | `/api/auth/register` | Public | Register a participant account |
| `POST` | `/api/auth/login` | Public | Authenticate and receive a 7-day JWT |
| `GET` / `PUT` | `/api/auth/me`, `/api/auth/profile` | JWT | Fetch or update builder profile |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/applications` | JWT | Personal hackathon application tracker |
| `GET` / `POST` / `DELETE` | `/api/bookmarks` | JWT | Manage saved hackathons |
| `GET` / `POST` / `DELETE` | `/api/certificates` | JWT | Upload & manage certificate files |
| `GET` | `/api/reports/participant` | JWT | Generate & download PDF activity report |

</details>

---

## Project Structure

```text
HackHub/
├── hackhub-backend/
│   ├── middleware/auth.js         # Bearer JWT verification
│   ├── routes/                    # auth, hackathons, applications, bookmarks, certificates, reports
│   ├── services/aggregator.js     # 5-source fetchers, normalizer, upsert & 5h scheduler
│   ├── uploads/certificates/      # Uploaded certificate storage
│   ├── db.js                      # SQLite schema, migrations & demo participant seed
│   └── server.js                  # Express app entry point (API + static frontend)
└── hackhub-frontend/
    ├── css/                       # styles.css, animations.css, responsive.css
    ├── js/                        # utils.js (Icons + CalendarExport), api.js, auth.js, main.js, hackathons.js, calendar.js, dashboard.js
    └── *.html                     # index, hackathons, hackathon-details, calendar, bookmarks, certificates, participant-dashboard, login, register
```

---

## Deployment & Roadmap

### Deploying to Production
- **Database (Neon PostgreSQL):** Set `DATABASE_URL` to your Neon PostgreSQL connection string—`db.js` automatically switches from local SQLite to Neon (`pg` pool with SSL) and creates all tables & indexes on startup.
- **Environment:** Set `NODE_ENV=production` and a strong random `JWT_SECRET`.
- **Start Command:** `cd hackhub-backend && npm start`

### Roadmap
- [x] Dual PostgreSQL (Neon) + SQLite storage adapter for zero-volume cloud deploys
- [ ] Automated API & parser regression suite (`Supertest` + fixture snapshots)
- [ ] GitHub Actions CI workflow for linting, syntax checks, and smoke tests
- [ ] Scheduled email/webhook deadline alerts for bookmarked hackathons
