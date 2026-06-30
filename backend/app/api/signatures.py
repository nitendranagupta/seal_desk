from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session, joinedload

from app.core.auth import get_current_user
from app.core.constants import AuditAction, DocumentStatus, SignerStatus
from app.db.session import get_db
from app.models.document import Document
from app.models.document_signer import DocumentSigner
from app.models.public_link import PublicLink
from app.models.signature import Signature
from app.models.signature_field import SignatureField
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.signature import SignatureCreate, SignatureFieldCreate, SignatureFieldOut, SignatureFieldUpdate, SignatureOut
from app.services.audit_service import log_action
from app.services.document_service import get_owned_document
from app.services.pdf_service import finalize_pdf


router = APIRouter(prefix="/signatures", tags=["signatures"])


def _check_document_status(db: Session, document: Document) -> None:
    all_signers = db.query(DocumentSigner).filter(DocumentSigner.document_id == document.id).all()
    if not all_signers:
        return
    if all(s.status == SignerStatus.SIGNED.value for s in all_signers):
        document.status = DocumentStatus.SIGNING_COMPLETED.value
    elif any(s.status == SignerStatus.SIGNED.value for s in all_signers):
        document.status = DocumentStatus.SIGNED.value


# --- Static routes FIRST (before any {id} routes) ---


@router.post("/fields", response_model=SignatureFieldOut, status_code=201)
def create_field(
    payload: SignatureFieldCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document = get_owned_document(db, payload.document_id, current_user)
    field = SignatureField(**payload.model_dump())
    db.add(field)
    db.flush()
    log_action(
        db,
        action=AuditAction.ADD_SIGNATURE_FIELD.value,
        message=f"Signature field added on page {field.page}",
        document_id=document.id,
        user_id=current_user.id,
        actor_email=current_user.email,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(field)
    return field


@router.get("/my-pending")
def my_pending_documents(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    signers = (
        db.query(DocumentSigner)
        .filter(DocumentSigner.email == current_user.email.lower())
        .all()
    )
    result = []
    for signer in signers:
        doc = db.query(Document).options(
            joinedload(Document.fields).joinedload(SignatureField.signatures),
            joinedload(Document.signers)
        ).filter(Document.id == signer.document_id).first()
        if not doc:
            continue
        my_fields = [f for f in doc.fields if f.signer_id == signer.id]
        unsigned = [f for f in my_fields if not f.signatures]
        if not unsigned:
            continue
        result.append({
            "document_id": doc.id,
            "title": doc.title,
            "filename": doc.filename,
            "status": doc.status,
            "created_at": doc.created_at.isoformat() if doc.created_at else None,
            "signer_id": signer.id,
            "signer_status": signer.status,
            "assigned_fields": [
                {"id": f.id, "page": f.page, "x": f.x, "y": f.y, "width": f.width, "height": f.height, "label": f.label}
                for f in my_fields
            ],
        })
    return result


@router.get("/my-signed")
def my_signed_documents(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    signers = (
        db.query(DocumentSigner)
        .filter(DocumentSigner.email == current_user.email.lower(), DocumentSigner.status == SignerStatus.SIGNED.value)
        .all()
    )
    result = []
    for signer in signers:
        doc = db.query(Document).options(
            joinedload(Document.fields), joinedload(Document.signers)
        ).filter(Document.id == signer.document_id).first()
        if doc:
            result.append({
                "document_id": doc.id,
                "title": doc.title,
                "filename": doc.filename,
                "status": doc.status,
                "created_at": doc.created_at.isoformat() if doc.created_at else None,
                "signed_at": signer.signed_at.isoformat() if signer.signed_at else None,
            })
    return result


@router.post("/self", response_model=SignatureOut, status_code=201)
def self_sign(payload: SignatureCreate, request: Request, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    field = db.get(SignatureField, payload.field_id)
    if not field or not field.signer_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Field not found or not assigned to you")
    signer = db.get(DocumentSigner, field.signer_id)
    if not signer or signer.email.lower() != current_user.email.lower():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This field is not assigned to you")
    existing = db.query(Signature).filter(Signature.field_id == field.id, Signature.signer_id == signer.id).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You have already signed this field")
    signature = Signature(**payload.model_dump(), signer_id=signer.id)
    db.add(signature)
    db.flush()
    all_fields = db.query(SignatureField).filter(SignatureField.signer_id == signer.id).all()
    signed_ids = [s.field_id for s in db.query(Signature).filter(Signature.signer_id == signer.id).all()]
    if all(f.id in signed_ids for f in all_fields):
        signer.status = SignerStatus.SIGNED.value
        signer.signed_at = datetime.utcnow()
    document = db.get(Document, field.document_id)
    if document:
        _check_document_status(db, document)
    log_action(
        db,
        action=AuditAction.SIGN_DOCUMENT.value,
        message=f"{current_user.email} signed a field",
        document_id=field.document_id,
        user_id=current_user.id,
        actor_email=current_user.email,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(signature)
    return signature


# --- Routes with path params that are more specific than /{document_id} ---


@router.delete("/fields/{field_id}", response_model=MessageResponse)
def delete_field(field_id: str, request: Request, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    field = db.get(SignatureField, field_id)
    if not field:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signature field not found")
    document = get_owned_document(db, field.document_id, current_user)
    log_action(
        db,
        action="DELETE_SIGNATURE_FIELD",
        message=f"Signature field removed from page {field.page}",
        document_id=document.id,
        user_id=current_user.id,
        actor_email=current_user.email,
        ip_address=request.client.host if request.client else None,
    )
    db.delete(field)
    db.commit()
    return MessageResponse(message="Signature field deleted")


@router.patch("/fields/{field_id}", response_model=SignatureFieldOut)
def update_field(field_id: str, payload: SignatureFieldUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    field = db.get(SignatureField, field_id)
    if not field:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signature field not found")
    doc = db.get(Document, field.document_id)
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    is_owner = doc.owner_id == current_user.id
    is_assigned_signer = False
    if field.signer_id:
        signer = db.get(DocumentSigner, field.signer_id)
        is_assigned_signer = signer is not None and signer.email.lower() == current_user.email.lower()
    if not is_owner and not is_assigned_signer:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to modify this field")
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(field, key, value)
    db.commit()
    db.refresh(field)
    return field


@router.post("/finalize/{document_id}", response_model=MessageResponse)
def finalize_document(
    document_id: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document = (
        db.query(Document)
        .filter(Document.id == document_id, Document.owner_id == current_user.id)
        .first()
    )
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    try:
        document.signed_path = finalize_pdf(document, db=db)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate signed PDF: {exc}",
        ) from exc
    document.status = DocumentStatus.SIGNING_COMPLETED.value
    log_action(
        db,
        action=AuditAction.FINALIZE_DOCUMENT.value,
        message=f"{document.title} finalized",
        document_id=document.id,
        user_id=current_user.id,
        actor_email=current_user.email,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return MessageResponse(message="Document finalized")


@router.post("/assign/{field_id}/{signer_id}", response_model=SignatureFieldOut)
def assign_field_to_signer(
    field_id: str,
    signer_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    field = db.get(SignatureField, field_id)
    if not field:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Field not found")
    get_owned_document(db, field.document_id, current_user)
    signer = db.get(DocumentSigner, signer_id)
    if not signer or signer.document_id != field.document_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signer not found for this document")
    field.signer_id = signer_id
    db.commit()
    db.refresh(field)
    return field


@router.post("/reject/{field_id}", response_model=SignatureFieldOut)
def reject_field(field_id: str, payload: MessageResponse, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    field = db.get(SignatureField, field_id)
    if not field or not field.signer_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Field not found or not assigned")
    signer = db.get(DocumentSigner, field.signer_id)
    if not signer or signer.email.lower() != current_user.email.lower():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    if field.signatures:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Field already signed")
    field.is_rejected = True
    field.rejection_reason = payload.message
    signer.status = SignerStatus.REJECTED.value
    db.commit()
    db.refresh(field)
    return field


@router.post("/unreject/{field_id}", response_model=SignatureFieldOut)
def unreject_field(field_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    field = db.get(SignatureField, field_id)
    if not field:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Field not found")
    doc = db.get(Document, field.document_id)
    if not doc or doc.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    field.is_rejected = False
    field.rejection_reason = None
    db.commit()
    db.refresh(field)
    return field


@router.post("/public/{token}", response_model=SignatureOut, status_code=201)
def sign_for_signer(token: str, payload: SignatureCreate, request: Request, db: Session = Depends(get_db)):
    public_link = db.query(PublicLink).filter(PublicLink.token == token).first()
    if not public_link or public_link.expires_at < datetime.utcnow():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signing link expired or invalid")

    signer = db.get(DocumentSigner, public_link.signer_id)
    field = db.get(SignatureField, payload.field_id)
    if not signer or not field or signer.document_id != field.document_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signing field not found")

    signature = Signature(**payload.model_dump(), signer_id=signer.id)
    db.add(signature)
    db.flush()
    signer.status = SignerStatus.SIGNED.value
    signer.signed_at = datetime.utcnow()
    document = db.get(Document, field.document_id)
    if document:
        _check_document_status(db, document)
    log_action(
        db,
        action=AuditAction.SIGN_DOCUMENT.value,
        message=f"{signer.email} signed a field",
        document_id=field.document_id,
        actor_email=signer.email,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(signature)
    return signature


# --- Generic {document_id} route LAST ---


@router.get("/{document_id}", response_model=list[SignatureFieldOut])
def list_fields(document_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, current_user)
    return document.fields
