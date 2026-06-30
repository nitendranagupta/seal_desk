# Document Signature SaaS

A DocuSign-style portfolio project with FastAPI, React, PDF upload, signature placement, public signing links, signed PDF generation, and audit logs.

## Features

- JWT authentication with password hashing.
- PDF upload validation and local storage.
- Signature field placement with stored page coordinates.
- Signer management and tokenized public signing links.
- Typed signature capture for public signers.
- Signed PDF generation with PyMuPDF.
- Document status tracking and audit trail events.
- React dashboard for upload, signer, field, and audit workflows.

## Run Locally

Backend:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and create an account.

## Project Structure

- `backend/app/api`: FastAPI routers.
- `backend/app/models`: SQLAlchemy models.
- `backend/app/services`: auth, audit, PDF, and storage logic.
- `frontend/src/pages`: React application screens.
- `frontend/src/components`: reusable UI pieces.
- `docs`: API, schema, architecture, and deployment notes.

## Next Production Steps

- Add Alembic migrations instead of startup table creation.
- Add refresh tokens and forgot password email.
- Replace local uploads with object storage.
- Add real PDF rendering with `react-pdf`.
- Add drawn and uploaded signature capture.
- Add organization roles and sequential signing.
"# seal_desk" 
