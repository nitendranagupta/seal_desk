from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.audit_log import AuditLog
from app.models.user import User
from app.schemas.audit import AuditOut
from app.services.document_service import get_owned_document


router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("/{document_id}", response_model=list[AuditOut])
def document_audit(document_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_owned_document(db, document_id, current_user)
    return db.query(AuditLog).filter(AuditLog.document_id == document_id).order_by(AuditLog.timestamp.desc()).all()
