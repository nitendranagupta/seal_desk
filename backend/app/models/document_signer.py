from datetime import datetime
from uuid import uuid4

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.constants import SignerStatus
from app.db.database import Base


class DocumentSigner(Base):
    __tablename__ = "document_signers"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid4()))
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id"), index=True)
    name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    email: Mapped[str] = mapped_column(String(255), index=True)
    status: Mapped[str] = mapped_column(String(40), default=SignerStatus.PENDING.value)
    signed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    document = relationship("Document", back_populates="signers")
    assigned_fields = relationship("SignatureField", back_populates="signer")
    signatures = relationship("Signature", back_populates="signer", cascade="all, delete-orphan")
    public_links = relationship("PublicLink", back_populates="signer", cascade="all, delete-orphan")
