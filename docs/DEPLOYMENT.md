# Deployment

## Local

Start the backend:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Start the frontend:

```bash
cd frontend
npm install
npm run dev
```

## Production Notes

- Replace `SECRET_KEY`.
- Use PostgreSQL by setting `DATABASE_URL`.
- Move storage to S3, Supabase Storage, or Cloudflare R2.
- Add real email delivery through SMTP, Resend, or FastAPI-Mail.
