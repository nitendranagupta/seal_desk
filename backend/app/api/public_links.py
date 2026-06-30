from datetime import datetime, timedelta
from secrets import token_urlsafe

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, joinedload

from app.core.auth import get_current_user
from app.core.config import get_settings
from app.core.constants import AuditAction, SignerStatus
from app.db.session import get_db
from app.models.document import Document
from app.models.document_signer import DocumentSigner
from app.models.public_link import PublicLink
from app.models.user import User
from app.schemas.document import PublicLinkOut, PublicSigningDocumentOut
from app.services.audit_service import log_action
from app.services.document_service import get_owned_document
from app.services.storage_service import resolve_upload_path


router = APIRouter(prefix="/public-links", tags=["public links"])


@router.post("/{document_id}/{signer_id}", response_model=PublicLinkOut, status_code=201)
def create_link(
    document_id: str,
    signer_id: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    document = get_owned_document(db, document_id, current_user)
    signer = db.get(DocumentSigner, signer_id)
    if not signer or signer.document_id != document.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signer not found")

    public_link = PublicLink(
        document_id=document.id,
        signer_id=signer.id,
        token=token_urlsafe(32),
        created_at=datetime.utcnow(),
        expires_at=datetime.utcnow() + timedelta(hours=settings.public_link_hours),
    )
    db.add(public_link)
    db.flush()
    log_action(
        db,
        action=AuditAction.CREATE_PUBLIC_LINK.value,
        message=f"Public signing link created for {signer.email}",
        document_id=document.id,
        user_id=current_user.id,
        actor_email=current_user.email,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return PublicLinkOut(token=public_link.token, signer_email=signer.email, expires_at=public_link.expires_at)


@router.get("/{token}/file")
def serve_public_pdf(token: str, db: Session = Depends(get_db)):
    public_link = db.query(PublicLink).filter(PublicLink.token == token).first()
    if not public_link or public_link.expires_at < datetime.utcnow():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signing link expired or invalid")
    document = db.get(Document, public_link.document_id)
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    file_path = resolve_upload_path(document.original_path, "originals", document.filename)
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PDF file not found on disk")
    return FileResponse(path=str(file_path), media_type="application/pdf", filename=document.filename)


@router.get("/{token}")
def open_link(token: str, request: Request, db: Session = Depends(get_db)):
    try:
        public_link = db.query(PublicLink).filter(PublicLink.token == token).first()
        if not public_link or public_link.expires_at < datetime.utcnow():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signing link expired or invalid")

        signer = public_link.signer
        if signer.status == SignerStatus.PENDING.value:
            signer.status = SignerStatus.VIEWED.value
        document = db.query(Document).options(
            joinedload(Document.fields),
            joinedload(Document.signers),
        ).filter(Document.id == public_link.document_id).first()
        log_action(
            db,
            action=AuditAction.OPEN_SIGN_LINK.value,
            message=f"{signer.email} opened signing link",
            document_id=public_link.document_id,
            actor_email=signer.email,
            ip_address=request.client.host if request.client else None,
        )
        db.commit()
        result = {
            "id": document.id,
            "title": document.title,
            "filename": document.filename,
            "status": document.status,
            "created_at": document.created_at.isoformat() if document.created_at else None,
            "updated_at": document.updated_at.isoformat() if document.updated_at else None,
            "signed_path": document.signed_path,
            "fields": [
                {
                    "id": f.id,
                    "document_id": f.document_id,
                    "page": f.page,
                    "x": f.x,
                    "y": f.y,
                    "width": f.width,
                    "height": f.height,
                    "required": f.required,
                }
                for f in document.fields
            ],
            "signers": [
                {
                    "id": s.id,
                    "name": s.name,
                    "email": s.email,
                    "status": s.status,
                    "signed_at": s.signed_at.isoformat() if s.signed_at else None,
                }
                for s in document.signers
            ],
            "signer_id": signer.id,
        }
        return result
    except HTTPException:
        raise
    except Exception as exc:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(exc))
