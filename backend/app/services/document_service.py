from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.document import Document
from app.models.user import User


def get_owned_document(db: Session, document_id: str, user: User) -> Document:
    document = db.query(Document).filter(Document.id == document_id, Document.owner_id == user.id).first()
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return document
