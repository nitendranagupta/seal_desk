from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog


def log_action(
    db: Session,
    *,
    action: str,
    message: str,
    document_id: str | None = None,
    user_id: str | None = None,
    actor_email: str | None = None,
    ip_address: str | None = None,
) -> AuditLog:
    audit_log = AuditLog(
        action=action,
        message=message,
        document_id=document_id,
        user_id=user_id,
        actor_email=actor_email,
        ip_address=ip_address,
    )
    db.add(audit_log)
    return audit_log
