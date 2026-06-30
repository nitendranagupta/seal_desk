from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from app.schemas.signature import SignatureFieldOut


class SignerCreate(BaseModel):
    name: str | None = Field(default=None, max_length=120)
    email: EmailStr


class SignerOut(BaseModel):
    id: str
    name: str | None
    email: EmailStr
    status: str
    signed_at: datetime | None

    model_config = {"from_attributes": True}


class DocumentOut(BaseModel):
    id: str
    title: str
    filename: str
    status: str
    created_at: datetime
    updated_at: datetime
    signed_path: str | None
    fields: list[SignatureFieldOut] = []
    signers: list[SignerOut] = []

    model_config = {"from_attributes": True}


class DocumentBrief(BaseModel):
    id: str
    title: str
    filename: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class PublicLinkOut(BaseModel):
    token: str
    signer_email: EmailStr
    expires_at: datetime


class PublicSigningDocumentOut(DocumentOut):
    signer_id: str


class DashboardOut(BaseModel):
    total_documents: int
    pending_signatures: int
    completed_documents: int
    rejected_documents: int
    recent_documents: list[DocumentBrief]
