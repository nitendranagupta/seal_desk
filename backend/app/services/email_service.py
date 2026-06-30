from app.models.document_signer import DocumentSigner
from app.models.public_link import PublicLink


def build_signing_email(signer: DocumentSigner, public_link: PublicLink, frontend_url: str) -> dict[str, str]:
    return {
        "to": signer.email,
        "subject": "Document signature requested",
        "body": f"Open {frontend_url.rstrip('/')}/sign/{public_link.token} to review and sign the document.",
    }
