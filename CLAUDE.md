# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project shape

Full-stack, containerized. Two deployable containers via `docker-compose.yml`: `db` (Postgres) and `app` (Express serving the API **and** the built client on port 8080). Frontend in `client/`, backend in `server/`. Deployed to a VPS (Linode), not Cloudflare anymore.

## Commands

Containers (preferred):
- `cp .env.example .env` then `docker compose up -d --build` — full stack on http://localhost:8080
- `docker compose down` (keep data) / `docker compose down -v` (wipe DB volume)

Client only (`client/`):
- `npm install`; `npm run dev` — Vite dev server on `0.0.0.0`, proxies `/exercise-api/*` → ExerciseDB and `/api/*` → backend (`localhost:8080`, override with `VITE_API_TARGET`)
- `npm run build` — production build to `client/dist/` (copied into the server image's `public/`)

Server only (`server/`): `npm install`; `npm run dev` (needs `DATABASE_URL`, `JWT_SECRET` env); `npm test`.

Tests: `npm test` in `client/` (block logic) and in `server/`. No linter or typechecker is configured.

## Backend (`server/`)

Express, ES modules, Node 20. `src/index.js` waits for the DB (`db.js` retries `SELECT 1`), mounts `/api` routes, then serves the static client from `../public` with an `index.html` fallback for non-`/api` paths.
- `auth.js` — bcrypt password hashing + JWT in an httpOnly `shred_session` cookie (`requireAuth`). Cookie is `Secure` only when the request is HTTPS or its host matches the https `PUBLIC_URL` (so LAN/`http://IP:8080` testing works). Registration is closed unless `ALLOW_REGISTRATION=true` or the email is in `ALLOWED_EMAILS`; `GET /api/auth/config` tells the client.
- `plan-validate.js` — `validatePlan`, used by `POST /api/plan/apply`, which saves a plan and records the old one in `plan_changes` (undo with `/api/plan/undo`). Plans with `source: "import"` come from a removed PDF import and are never auto-replaced by a `PLAN_VERSION` bump.
- `routes.js` — `/api/auth/{register,login,me}`, `/api/progress` (GET/PUT one JSONB blob per user) and `/api/plan` (GET/PUT). The app has no AI features; they were removed on purpose.
- `db/init.sql` — `users`, `progress`, `plans` tables. Mounted into Postgres `/docker-entrypoint-initdb.d`, runs **only on first boot of an empty volume**. Schema changes after data exists need a manual migration or `down -v`.

## Frontend (`client/`)

React + Vite, no router, no TS. UI and default workout data live in `src/App.jsx`. `src/style.css` holds all styles. New modules: `src/api.js` (fetch wrapper, token in localStorage under `adam_shred_token`, all calls to same-origin `/api`) and `src/auth.jsx` (`AuthProvider`/`useAuth`, `AuthScreen` login-register, `LogoutButton`). `App.jsx` mounts `<AuthProvider><Root/></AuthProvider>`; `Root` gates the app behind login.

On login the app fetches the user's saved plan and progress from the server, then debounce-saves progress back (800ms). `days` is now React state (default `defaultDays`). localStorage (`PROGRESS_KEY`, `GIF_CACHE_KEY`) remains as an offline cache.

### Workout data
`DEFAULT_PLAN` in `src/planData.js` is the 8-week definition plan (mirrors the PDF tables exactly): `startDate`, `phases` (weeks 1–2 / 3–4 / 5–7 / 8 deload), `blocks.A.days` d1–d4 with `exercise(id, sets, reps, rest, cue, alternatives, { main, tag })`. Bump `PLAN_VERSION` to force-replace users' saved plans on next login. `EXERCISE_MEDIA` maps each alternative's `search` to a hand-verified GIF path in ExerciseGymGifsDB and/or a YouTube video ID (embedded via youtube-nocookie); searches not in the map fall back to the server lookup. Progress logs per date: `progress.log[YYYY-MM-DD][exerciseId] = [{ w, r, rir, done }]`.

### Bloques
`src/blocks.js` holds the pure block logic (dates, summary, archive, next block), tested in `blocks.test.js`. A finished block is archived as a compact snapshot in `progress.blocks` (no DB migration). `buildNextBlock` keeps exercises and their ids, so history continues, and applies a goal from `GOALS` (phases, calories, extra sets); the result has `source: "block"` and, like imports, is never replaced by a `PLAN_VERSION` bump. Exercise changes compare the same variant only and skip deload weeks. Body measurements live in `progress.checkins[date]` (`weight`, `waist`, `lowerWaist`, `chest`, `hip`, `arm`, `thigh`).

`ROUTINES` in `planData.js` holds two exercise sets (A = factory plan, B = ids `n1-…n4-`); `buildNextBlock({ routine: "nueva" })` swaps to the other one. `autoNextBlock` is a one-time switch: a stored factory plan (no `source`, not `sample`) becomes routine B starting 2026-12-21 on load, archiving the old block; undo sets `progress.skipAutoBlock`. `plan.doneBefore` lists week 1 days already trained with the previous routine.

### PWA
`client/public/` has the manifest, icons and `sw.js` (network-first page, cached shell for offline, never touches `/api`). Paths are relative so it works under `/gym-ai-web/`. Plan, progress and last user are cached in localStorage to open the app offline.

### GIF lookup pipeline
`loadGif(search, …)` fans out to several query variants (handles common name reorderings like `romanian deadlift dumbbell` ↔ `dumbbell romanian deadlift`), calls `${API_BASE}/search`, then `pickBestMatch` scores results by normalized name overlap. The chosen match's `gifUrl` (or `${STATIC_BASE}${id}.gif`) is cached in `localStorage` under `GIF_CACHE_KEY`. `NO_GIF_SEARCHES` is the skip-list for terms ExerciseDB has no usable GIF for (walking, stretching, vacuum) — those go straight to `failed`. `FALLBACK_GIFS` hardcodes overrides for known-bad matches.

### ExerciseDB API path (dev vs prod)
`API_BASE` switches on `import.meta.env.DEV`: dev uses `/exercise-api` (Vite proxies to ExerciseDB to bypass CORS); prod hits `https://oss.exercisedb.dev/api/v1/exercises` directly. This is separate from the app's own backend (same-origin `/api`, see `src/api.js`). `functions/exercise-api/search.js` is a leftover Cloudflare Pages Function, unused in the VPS deployment.

### Local persistence
Two `localStorage` keys via the `useLocalStorage` hook:
- `GIF_CACHE_KEY` (`adam_shred_react_gifs_v2`) — `{ [search]: { gif, id, name, status, ts } }`. Bump the `_v2` suffix to invalidate caches across users after a schema change.
- `PROGRESS_KEY` (`adam_shred_react_progress_v1`) — `{ [exId]: { [setNo]: { weight, reps, done } } }` where `exId = ${dayKey}-${slug(name)}-${index}`.

### Rest timer
Marking a set `done` auto-starts a `setInterval` countdown derived from the exercise's `rest` string (`parseRest` extracts the first integer). On completion it triggers `navigator.vibrate` if available. Only one timer at a time (top-level `timer` state).

## Notes for edits
- Keep the single-file structure in `App.jsx` unless splitting is explicitly requested — components (`GifBox`, `SetTracker`, `Stat`, `Info`) live alongside `App` intentionally.
- UI copy mixes Spanish (descriptions, labels) and English (cues) — preserve that mix.
- `lucide-react` is the only icon library; reuse it rather than adding another.
