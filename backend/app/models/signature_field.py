from uuid import uuid4

from sqlalchemy import Boolean, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class SignatureField(Base):
    __tablename__ = "signature_fields"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid4()))
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id"), index=True)
    signer_id: Mapped[str | None] = mapped_column(ForeignKey("document_signers.id"), nullable=True, index=True)
    page: Mapped[int] = mapped_column(Integer)
    x: Mapped[float] = mapped_column(Float)
    y: Mapped[float] = mapped_column(Float)
    width: Mapped[float] = mapped_column(Float, default=180)
    height: Mapped[float] = mapped_column(Float, default=60)
    required: Mapped[bool] = mapped_column(Boolean, default=True)
    label: Mapped[str] = mapped_column(String(100), default="Sign here")
    is_rejected: Mapped[bool] = mapped_column(Boolean, default=False)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    document = relationship("Document", back_populates="fields")
    signer = relationship("DocumentSigner", back_populates="assigned_fields")
    signatures = relationship("Signature", back_populates="field", cascade="all, delete-orphan")

    @property
    def signature(self):
        return self.signatures[0] if self.signatures else None
