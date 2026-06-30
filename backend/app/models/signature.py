from datetime import datetime
from uuid import uuid4

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class Signature(Base):
    __tablename__ = "signatures"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid4()))
    field_id: Mapped[str] = mapped_column(ForeignKey("signature_fields.id"), index=True)
    signer_id: Mapped[str] = mapped_column(ForeignKey("document_signers.id"), index=True)
    signature_type: Mapped[str] = mapped_column(String(30), default="typed")
    signature_text: Mapped[str | None] = mapped_column(String(255), nullable=True)
    image_data: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    field = relationship("SignatureField", back_populates="signatures")
    signer = relationship("DocumentSigner", back_populates="signatures")
