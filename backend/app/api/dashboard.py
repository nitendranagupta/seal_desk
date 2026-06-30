from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.document import Document
from app.models.user import User
from app.schemas.document import DashboardOut


router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", response_model=DashboardOut)
def dashboard(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Document.status, func.count(Document.id))
        .filter(Document.owner_id == current_user.id)
        .group_by(Document.status)
        .all()
    )
    counts = {status: count for status, count in rows}
    recent = (
        db.query(Document)
        .filter(Document.owner_id == current_user.id)
        .order_by(Document.created_at.desc())
        .limit(5)
        .all()
    )
    return DashboardOut(
        total_documents=sum(counts.values()),
        pending_signatures=counts.get("sent", 0) + counts.get("viewed", 0),
        completed_documents=counts.get("signed", 0),
        rejected_documents=counts.get("rejected", 0),
        recent_documents=recent,
    )
