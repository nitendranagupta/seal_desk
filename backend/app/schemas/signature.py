from datetime import datetime

from pydantic import BaseModel, Field


class SignatureFieldCreate(BaseModel):
    document_id: str
    page: int = Field(ge=1)
    x: float = Field(ge=0)
    y: float = Field(ge=0)
    width: float = Field(default=180, gt=0)
    height: float = Field(default=60, gt=0)
    required: bool = True
    label: str = Field(default="Sign here", max_length=100)
    signer_id: str | None = None


class SignatureFieldUpdate(BaseModel):
    x: float | None = Field(default=None, ge=0)
    y: float | None = Field(default=None, ge=0)
    width: float | None = Field(default=None, gt=0)
    height: float | None = Field(default=None, gt=0)
    label: str | None = Field(default=None, max_length=100)
    signer_id: str | None = None


class SignatureBrief(BaseModel):
    id: str
    signature_type: str
    signature_text: str | None
    image_data: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class SignatureFieldOut(BaseModel):
    id: str
    document_id: str
    signer_id: str | None
    page: int
    x: float
    y: float
    width: float
    height: float
    required: bool
    label: str
    is_rejected: bool = False
    rejection_reason: str | None = None
    signature: SignatureBrief | None = None

    model_config = {"from_attributes": True}


class SignatureCreate(BaseModel):
    field_id: str
    signature_type: str = Field(default="typed", pattern="^(typed|drawn|uploaded)$")
    signature_text: str | None = Field(default=None, max_length=255)
    image_data: str | None = None


class SignatureOut(BaseModel):
    id: str
    field_id: str
    signer_id: str
    signature_type: str
    signature_text: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
