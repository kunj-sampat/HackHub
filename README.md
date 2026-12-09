# HackHub

**Unified Live Hackathon Index** — aggregating active and upcoming hackathons from **3 Indian platforms** (**Unstop**, **Devfolio**, **Devnovate**) and **2 global + Indian platforms** (**Devpost**, **Major League Hacking / MLH**) into a single searchable workspace with an automatic **5-hour refresh cycle**.

---

## Key Features

- **5-Source Live Aggregation (`5-Hour Auto-Sync`)**
  - **India (3):** [Unstop](https://unstop.com/hackathons), [Devfolio](https://devfolio.co/hackathons), [Devnovate](https://devnovate.co)
  - **Global + India (2):** [Devpost](https://devpost.com/hackathons), [Major League Hacking (MLH)](https://mlh.io/seasons/2027/events)
  - Deduplicates listings by `(source_platform, external_id)`, updates timelines/deadlines, closes expired events, and logs every sync run in SQLite (`sync_logs`).
  - Includes a **Live Index Monitor** on the home page with per-platform counts and a cooldown-protected manual **Refresh** trigger.
- **Practical Quick Filters & Deep Search**
  - Filter by **Region** (`India`, `Global`), **Source Platform**, **Track/Category** (AI/ML, Web3, FinTech, HealthTech, EdTech, Climate, Gaming, CyberSec, IoT, Social Impact), **Format** (`Online`, `In-Person`, `Hybrid`), **Status** (`Open`, `Closing Soon`, `Upcoming`), and combinable **Quick Filters**:
    - **Free Only** (`is_free = 1`)
    - **Cash Prizes** (monetary prize pools in `₹` / `$` / cash awards)
    - **Solo Friendly** (`team_min <= 1`)
- **Side-by-Side Hackathon Compare Tray**
  - Select up to **3 hackathons** across pages using the compare toggle on any card or details page, then open a side-by-side comparison modal covering platform, region, status, registration deadline, dates, prize pool, entry fee, team size, format, location, and registrations.
- **One-Click Google Calendar & `.ics` Export**
  - Add any hackathon directly to **Google Calendar** with pre-filled event dates, prize pool, deadline, and official link, or download an RFC 5545 **`.ics` calendar invite** (including a 1-day-before deadline reminder alarm).
- **Unified Event Calendar**
  - Monthly calendar view displaying start dates and registration deadlines across all 5 sources with region filtering and a day-by-day event drawer.
- **Participant Workspace**
  - JWT-authenticated builder accounts (`participant`) with saved bookmarks, personal application tracking (`applied` → `submitted` → `completed`), certificate uploads (images & PDFs), profile settings, and **PDF Activity Report** export via `pdfkit`.
- **Dual Theme Support**
  - Defaults to **Royal Obsidian Dark Mode** (`#0a0b0e`) with a one-click toggle to **Warm Cream & Peach Light Mode** (`#faf8f5`).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Node.js, Express (`^4.18.2`), JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `multer`, `pdfkit` |
| **Database** | SQLite (`sqlite3` with WAL mode & foreign keys enabled) |
| **Frontend** | Vanilla HTML5, CSS3 (custom design system + responsive grid), Vanilla ES6+ JavaScript, inline SVG icons |
| **Aggregation** | Native Node `fetch` against live public JSON/Markdown/HTML endpoints with 15s request timeouts & 5-hour scheduler |

---

## Project Structure

```text
hackhub/
├── hackhub-backend/
│   ├── middleware/
│   │   └── auth.js                # JWT verification middleware
│   ├── routes/
│   │   ├── auth.js                # Register, login, profile (/api/auth)
│   │   ├── hackathons.js          # Aggregated listing, filters, stats, sync (/api/hackathons)
│   │   ├── applications.js        # Personal application tracker (/api/applications)
│   │   ├── bookmarks.js           # Saved hackathons (/api/bookmarks)
│   │   ├── certificates.js        # Certificate upload & management (/api/certificates)
│   │   └── reports.js             # PDF activity report export (/api/reports)
│   ├── services/
│   │   └── aggregator.js          # 5-source fetcher, normalizer, upsert & 5h scheduler
│   ├── uploads/certificates/      # Uploaded certificate files
│   ├── db.js                      # SQLite schema, migration & participant seed
│   ├── server.js                  # Express entry point (serves API + frontend)
│   ├── package.json
│   └── .env
└── hackhub-frontend/
    ├── css/
    │   ├── styles.css             # Dark/Light theme tokens & component styles
    │   ├── animations.css         # Subtle motion & loading skeletons
    │   └── responsive.css         # Tablet & mobile breakpoints
    ├── js/
    │   ├── utils.js               # SVG Icons, CalendarExport (Google + .ics), theme, toast/modal
    │   ├── api.js                 # Centralized API client
    │   ├── auth.js                # Session management & navbar hydration
    │   ├── main.js                # Home page, shared card builder & CompareTray
    │   ├── hackathons.js          # Explore filters & Hackathon Details page
    │   ├── calendar.js            # Calendar, Bookmarks & Certificates pages
    │   └── dashboard.js           # Participant workspace & PDF download
    ├── index.html                 # Landing page & Live Index Monitor
    ├── hackathons.html            # Browse & filter directory
    ├── hackathon-details.html     # Event dossier, Google Cal/.ics export & tracker
    ├── calendar.html              # Monthly hackathon & deadline calendar
    ├── bookmarks.html             # Saved hackathons
    ├── certificates.html          # Certificates & participation timeline
    ├── participant-dashboard.html # Personal builder dashboard
    ├── login.html                 # Participant sign-in
    └── register.html              # Participant registration
```

---

## Getting Started

### Prerequisites
- **Node.js** `v18+` (uses built-in `fetch` and `AbortSignal.timeout`)
- **npm**

### 1. Install Dependencies
```bash
cd hackhub-backend
npm install
```

### 2. Configure Environment Variables
Create or verify `hackhub-backend/.env`:
```env
PORT=3001
JWT_SECRET=your_secure_random_jwt_secret
NODE_ENV=development
```

### 3. Start the Server
```bash
npm start
```
The Express server serves both the REST API (`/api/*`) and all frontend static pages on **`http://localhost:3001`**.

On first boot, HackHub initializes the SQLite database (`hackhub.db`), seeds a demo participant account, and triggers an initial sync across all 5 platforms. Subsequent refreshes run automatically every **5 hours**.

**Demo Participant Account:**
- **Email:** `participant@hackhub.com`
- **Password:** `participant123`

---

## API Overview

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check & server version |
| `GET` | `/api/hackathons` | Public | Filterable, paginated hackathons (`search`, `region`, `source`, `category`, `mode`, `status`, `free`, `cash`, `solo`, `ids`, `sort`, `page`, `limit`) |
| `GET` | `/api/hackathons/stats` | Public | Live active counts (total, India vs Global, registrations) |
| `GET` | `/api/hackathons/sync-status` | Public | Latest sync timestamp, interval (`5h`), and per-source active counts |
| `POST` | `/api/hackathons/sync` | Public | Manual 5-source refresh (60-second cooldown) |
| `GET` | `/api/hackathons/:id` | Public | Single hackathon detail by `id` or `slug` |
| `POST` | `/api/auth/register` | Public | Register a participant account |
| `POST` | `/api/auth/login` | Public | Sign in and receive JWT |
| `GET` / `PUT` | `/api/auth/me`, `/api/auth/profile` | JWT | Fetch or update builder profile |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/applications` | JWT | Personal hackathon application tracker |
| `GET` / `POST` / `DELETE` | `/api/bookmarks` | JWT | Saved hackathons |
| `GET` / `POST` / `DELETE` | `/api/certificates` | JWT | Upload & manage certificates |
| `GET` | `/api/reports/participant` | JWT | Download participant PDF activity report |

---

## Deployment Notes

1. **Set a strong `JWT_SECRET`** and `NODE_ENV=production` in your hosting provider's environment variables.
2. **Persist SQLite & Uploads:** Because HackHub writes to `hackhub-backend/hackhub.db` and `hackhub-backend/uploads/certificates/`, mount a persistent volume when deploying on platforms like **Railway**, **Render (with Persistent Disk)**, or **Fly.io** so user accounts, bookmarks, and uploaded certificates persist across redeploys.
3. **Single-Service Hosting:** Since [server.js](hackhub-backend/server.js) serves both the API and `../hackhub-frontend`, you only need to deploy one Node.js web service (`cd hackhub-backend && npm start`).
