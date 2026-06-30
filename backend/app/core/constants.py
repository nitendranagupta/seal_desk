from enum import StrEnum


class DocumentStatus(StrEnum):
    DRAFT = "draft"
    SENT = "sent"
    VIEWED = "viewed"
    SIGNED = "signed"
    SIGNING_COMPLETED = "signing_completed"
    REJECTED = "rejected"
    EXPIRED = "expired"


class SignerStatus(StrEnum):
    PENDING = "pending"
    VIEWED = "viewed"
    SIGNED = "signed"
    REJECTED = "rejected"
    EXPIRED = "expired"


class AuditAction(StrEnum):
    REGISTER = "REGISTER"
    LOGIN = "LOGIN"
    UPLOAD_DOCUMENT = "UPLOAD_DOCUMENT"
    VIEW_DOCUMENT = "VIEW_DOCUMENT"
    ADD_SIGNATURE_FIELD = "ADD_SIGNATURE_FIELD"
    ADD_SIGNER = "ADD_SIGNER"
    CREATE_PUBLIC_LINK = "CREATE_PUBLIC_LINK"
    OPEN_SIGN_LINK = "OPEN_SIGN_LINK"
    SIGN_DOCUMENT = "SIGN_DOCUMENT"
    FINALIZE_DOCUMENT = "FINALIZE_DOCUMENT"
    REJECT_DOCUMENT = "REJECT_DOCUMENT"
