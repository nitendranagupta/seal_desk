from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, joinedload

from app.core.auth import get_current_user
from app.core.constants import AuditAction, DocumentStatus
from app.db.session import get_db
from app.models.document import Document
from app.models.document_signer import DocumentSigner
from app.models.signature_field import SignatureField
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.document import DocumentOut, SignerCreate, SignerOut
from app.services.audit_service import log_action
from app.services.document_service import get_owned_document
from app.services.storage_service import resolve_upload_path, save_pdf


router = APIRouter(prefix="/docs", tags=["documents"])


@router.post("/upload", response_model=DocumentOut, status_code=201)
async def upload_document(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        filename, path = await save_pdf(file)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    document = Document(
        owner_id=current_user.id,
        title=file.filename or filename,
        filename=filename,
        original_path=path,
    )
    db.add(document)
    db.flush()
    log_action(
        db,
        action=AuditAction.UPLOAD_DOCUMENT.value,
        message=f"{current_user.email} uploaded {document.title}",
        document_id=document.id,
        user_id=current_user.id,
        actor_email=current_user.email,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(document)
    return document


@router.get("", response_model=list[DocumentOut])
def list_documents(
    status_filter: str | None = None,
    query: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    documents = db.query(Document).options(
        joinedload(Document.fields).joinedload(SignatureField.signatures),
        joinedload(Document.signers)
    ).filter(Document.owner_id == current_user.id)
    if status_filter:
        documents = documents.filter(Document.status == status_filter)
    if query:
        documents = documents.filter(Document.title.ilike(f"%{query}%"))
    return documents.order_by(Document.created_at.desc()).all()


@router.get("/{document_id}", response_model=DocumentOut)
def get_document(document_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = (
        db.query(Document)
        .options(
            joinedload(Document.fields).joinedload(SignatureField.signatures),
            joinedload(Document.signers)
        )
        .filter(Document.id == document_id, Document.owner_id == current_user.id)
        .first()
    )
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return document


@router.get("/{document_id}/file")
def serve_original_pdf(document_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, current_user)
    file_path = resolve_upload_path(document.original_path, "originals", document.filename)
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PDF file not found on disk")
    return FileResponse(
        path=str(file_path),
        media_type="application/pdf",
        filename=document.filename,
    )


@router.get("/{document_id}/signed-file")
def serve_signed_pdf(document_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, current_user)
    if not document.signed_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signed PDF not yet generated")
    signed_filename = f"{Path(document.filename).stem}_signed.pdf"
    file_path = resolve_upload_path(document.signed_path, "signed", signed_filename)
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signed PDF file not found on disk")
    stem = Path(document.filename).stem
    return FileResponse(
        path=str(file_path),
        media_type="application/pdf",
        filename=f"{stem}_signed.pdf",
    )


@router.delete("/{document_id}", response_model=MessageResponse)
def delete_document(document_id: str, request: Request, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, current_user)
    log_action(
        db,
        action="DELETE_DOCUMENT",
        message=f"{current_user.email} deleted {document.title}",
        document_id=document.id,
        user_id=current_user.id,
        actor_email=current_user.email,
        ip_address=request.client.host if request.client else None,
    )
    db.delete(document)
    db.commit()
    return MessageResponse(message="Document deleted")


@router.get("/{document_id}/signer-view", response_model=DocumentOut)
def signer_view_document(document_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = (
        db.query(Document)
        .options(
            joinedload(Document.fields).joinedload(SignatureField.signatures),
            joinedload(Document.signers)
        )
        .filter(Document.id == document_id)
        .first()
    )
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    is_signer = db.query(DocumentSigner).filter(
        DocumentSigner.document_id == document_id,
        DocumentSigner.email == current_user.email.lower()
    ).first()
    if not is_signer:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not a signer on this document")
    return document


@router.post("/{document_id}/signers", response_model=SignerOut, status_code=201)
def add_signer(
    document_id: str,
    payload: SignerCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document = get_owned_document(db, document_id, current_user)
    signer = DocumentSigner(document_id=document.id, name=payload.name, email=payload.email.lower())
    document.status = DocumentStatus.SENT.value
    db.add(signer)
    db.flush()
    log_action(
        db,
        action=AuditAction.ADD_SIGNER.value,
        message=f"{payload.email} added as signer",
        document_id=document.id,
        user_id=current_user.id,
        actor_email=current_user.email,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(signer)
    return signer
