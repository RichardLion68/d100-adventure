# D100

A D100-based RPG web app.

**Stack:** React + Vite + TypeScript. Fully client-side: there is no server. Game reference tables are bundled JSON and all adventurer data is stored in the browser (localStorage).

---

## Development

```bash
cd frontend
npm run dev
```

- App: http://localhost:5173

The frontend's `api/` modules still call `/api/...` paths, but `src/api/client.ts` now dispatches them to an in-browser router (`src/local/`) instead of a network request.

### Local data

- Reference data (armor, weapons, encounters, treasure, ...): `frontend/src/local/data/reference.json` (read-only; generated from the old SQLite seed data).
- Player data (adventurers, quest log, maps, ...): `localStorage` key `d100.db.v1`. Clearing site data erases it.

---

## Project Structure

```
D100/
├── frontend/              # React + Vite + TypeScript
│   └── src/
│       ├── api/           # API client (now dispatches locally)
│       ├── local/         # In-browser "backend": store, router, routes, reference data
│       ├── components/    # UI components
│       ├── hooks/         # Hooks
│       └── types/         # Shared TypeScript interfaces
└── backend/               # Legacy FastAPI backend (no longer used by the app)
```
