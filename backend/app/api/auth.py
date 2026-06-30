from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.constants import AuditAction
from app.db.session import get_db
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.user import UserOut
from app.services.audit_service import log_action
from app.services.auth_service import login_user, register_user


router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserOut, status_code=201)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    user = register_user(db, payload)
    log_action(
        db,
        action=AuditAction.REGISTER.value,
        message=f"{user.email} registered",
        user_id=user.id,
        actor_email=user.email,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    token = login_user(db, payload)
    log_action(
        db,
        action=AuditAction.LOGIN.value,
        message=f"{payload.email} logged in",
        actor_email=payload.email,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return token
