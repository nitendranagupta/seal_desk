# Architecture

The app is split into a FastAPI backend and Vite React frontend.

## Backend

- API routers live in `backend/app/api`.
- ORM models live in `backend/app/models`.
- Pydantic DTOs live in `backend/app/schemas`.
- Business logic lives in `backend/app/services`.
- Uploaded files are stored under `backend/app/uploads`.

## Frontend

- Route pages live in `frontend/src/pages`.
- API clients live in `frontend/src/api`.
- Shared UI components live in `frontend/src/components`.
- Auth state is provided by `frontend/src/context/AuthContext.tsx`.
