# D100

A D100-based RPG web app.

**Stack:** React + Vite + TypeScript (frontend) / FastAPI + SQLite (backend)

---

## Development

### Backend

```bash
cd backend
source venv/bin/activate
uvicorn main:app --reload --port 8000
```

- API: http://localhost:8000
- Swagger docs: http://localhost:8000/docs

### Frontend

```bash
cd frontend
npm run dev
```

- App: http://localhost:5173

Vite proxies all `/api` requests to the FastAPI backend automatically.

---

## Project Structure

```
D100/
├── frontend/          # React + Vite + TypeScript
│   └── src/
│       ├── api/       # Axios client
│       ├── components/# UI components
│       ├── hooks/     # React Query hooks
│       └── types/     # Shared TypeScript interfaces
└── backend/           # FastAPI
    ├── api/routes/    # Route handlers
    ├── models/        # SQLAlchemy models
    └── schemas/       # Pydantic schemas
```
