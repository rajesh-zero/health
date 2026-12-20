# Healthy

A clean, low-friction habit and metric planner designed to replace manual spreadsheets. Log daily values with one-tap toggles, smart pre-fills, and quick nudges; view automatic trend charts, rolling averages, heatmaps, and calendar views; and log entries remotely via API or iPhone Shortcuts.

## Features
- **Effortless Daily Check-Ins (`Today`):** Smart number inputs pre-filled from your last logged entry or profile baseline weight with slider and quick-nudge buttons, one-tap `Yes`/`No` habit toggles with streaks and weekly mini-dots, duration presets with tap-to-type exact minutes, rating scales, select chips, optional section grouping (`Morning`, `Workout`, `Evening`), and **Mark remaining Yes** with **Undo**.
- **Smart Day Status:** Mark days as `Normal`, `Sick`, `Rest`, or `Travel` so recovery days pause streaks and show cleanly on charts.
- **Multiple Planners & Templates:** Create and manage multiple planners (`Daily Health`, `Core Habits`, `Study & Focus`, `Strength & Cardio`, or blank), drag-and-drop reorder items inside **Planners**, customize API keys, nudge buttons, target bands, and archive/restore without losing history.
- **Calendar, Insights & History:** Interactive monthly **Calendar** with item filters and quick toggles; **Insights** with SVG trend lines, 7-day rolling averages, target bands, goal progress bars, projections, 12-week heatmap, and correlation hints; **History** sheet view with inline boolean toggles and forgiving CSV import/export (formula-safe).
- **REST API & iPhone Shortcuts:** Revocable SHA-256-hashed API keys (`Authorization: Bearer` / `X-API-Key`), `POST /api/v1/log` (values, relative deltas, batch logs, day status), `GET /api/v1/planners`, and `GET /api/v1/planners/:slug/latest?format=text` for widget/notification summaries.
- **Security & Mobile Polish:** `httpOnly` cookie-only JWT sessions, rate limiting, strict Helmet CSP, parameterized MySQL/MariaDB queries scoped by `user_id`, JSON backup/restore, password-confirmed account deletion, light/dark/system themes, PWA manifest, and iPhone Safari viewport polish.

## Quick Start (Local Development)

Prerequisites: **Node.js 20+** and **Docker Desktop** (for local MySQL 8.4).

```bash
git clone https://github.com/rajesh-zero/health.git
cd health

cp .env.example .env
# Edit .env: set a random JWT_SECRET (32+ chars), DB_PASSWORD=healthy_local_pass,
# and DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true (for local non-TLS Docker MySQL only)

docker compose up -d --wait
npm install
npm run build
npm start
```

Open `http://localhost:8080`. For hot-reload development, run `npm run dev`.

Generate a strong `JWT_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Scripts
- `npm run dev` — Run Express API (`:8080`) and Vite client (`:5173`) concurrently
- `npm run check` — Run client TypeScript check (`tsc --noEmit`) and server unit/API tests (`node --test`)
- `npm run build` — Install client dev dependencies (`--include=dev`) and build `client/dist/`
- `npm run package` — Create clean `healthy-hostinger-deploy.zip` (with `package.json` at root, excluding secrets, `node_modules/`, and `client/dist/`)
- `npm run build:zip` — Run `npm run build` and generate `healthy-hostinger-deploy.zip`
- `npm start` — Start the production monolith (`server/src/server.js`)

## Deploying to Hostinger
Run `npm run build:zip` to produce `healthy-hostinger-deploy.zip`, then follow [DEPLOY_HOSTINGER.md](DEPLOY_HOSTINGER.md).

## Project Structure
```
database/schema.sql       MySQL 8 / MariaDB 10.x schema
server/src/               Express API (config, middleware, repositories, services, routes, utils)
server/tests/             node:test unit & in-memory API integration tests
client/src/               React + TypeScript + Tailwind CSS v4 SPA
client/public/            Favicons, theme-init.js, PWA manifest
scripts/package-deploy.mjs Clean deployment zip packager
```
