from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import audit, auth, dashboard, documents, public_links, signatures, signers, users
from app.core.config import get_settings
from app.db import base
from app.db.database import engine
from app.services.storage_service import ensure_storage


settings = get_settings()
base.Base.metadata.create_all(bind=engine)
ensure_storage()

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix=settings.api_prefix)
app.include_router(users.router, prefix=settings.api_prefix)
app.include_router(documents.router, prefix=settings.api_prefix)
app.include_router(signatures.router, prefix=settings.api_prefix)
app.include_router(signers.router, prefix=settings.api_prefix)
app.include_router(public_links.router, prefix=settings.api_prefix)
app.include_router(audit.router, prefix=settings.api_prefix)
app.include_router(dashboard.router, prefix=settings.api_prefix)


@app.get("/health")
def health():
    return {"status": "ok"}
