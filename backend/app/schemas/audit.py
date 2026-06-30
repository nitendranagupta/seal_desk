from datetime import datetime

from pydantic import BaseModel


class AuditOut(BaseModel):
    id: str
    document_id: str | None
    user_id: str | None
    action: str
    actor_email: str | None
    ip_address: str | None
    message: str
    timestamp: datetime

    model_config = {"from_attributes": True}
