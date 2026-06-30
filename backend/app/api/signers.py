from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.document import Document
from app.models.document_signer import DocumentSigner
from app.models.user import User
from app.schemas.document import SignerOut


router = APIRouter(prefix="/signers", tags=["signers"])


@router.get("", response_model=list[SignerOut])
def list_signers(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(DocumentSigner)
        .join(DocumentSigner.document)
        .filter(Document.owner_id == current_user.id)
        .order_by(DocumentSigner.email)
        .all()
    )
