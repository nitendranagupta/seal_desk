from pathlib import Path, PureWindowsPath
from uuid import uuid4

from fastapi import UploadFile

from app.core.config import get_settings


def ensure_storage() -> None:
    settings = get_settings()
    for folder in ["originals", "signatures", "signed"]:
        (settings.storage_dir / folder).mkdir(parents=True, exist_ok=True)


def safe_pdf_name(filename: str) -> str:
    stem = Path(filename).stem.replace(" ", "_")[:80] or "document"
    return f"{stem}_{uuid4().hex}.pdf"


async def save_pdf(upload: UploadFile) -> tuple[str, str]:
    settings = get_settings()
    ensure_storage()
    if upload.content_type not in {"application/pdf", "application/x-pdf"}:
        raise ValueError("Only PDF uploads are allowed")

    filename = safe_pdf_name(upload.filename or "document.pdf")
    path = settings.storage_dir / "originals" / filename
    max_bytes = settings.max_upload_mb * 1024 * 1024
    total = 0

    with path.open("wb") as output:
        while chunk := await upload.read(1024 * 1024):
            total += len(chunk)
            if total > max_bytes:
                path.unlink(missing_ok=True)
                raise ValueError(f"PDF must be {settings.max_upload_mb} MB or smaller")
            output.write(chunk)

    return filename, str(path)


def resolve_upload_path(stored_path: str | None, folder: str, fallback_filename: str | None = None) -> Path:
    settings = get_settings()
    candidates: list[Path] = []

    if stored_path:
        path = Path(stored_path)
        candidates.append(path)
        if not path.is_absolute():
            candidates.append(settings.storage_dir / path)

        stored_filename = PureWindowsPath(stored_path).name or path.name
        if stored_filename:
            candidates.append(settings.storage_dir / folder / stored_filename)

    if fallback_filename:
        candidates.append(settings.storage_dir / folder / fallback_filename)

    seen: set[str] = set()
    for candidate in candidates:
        key = str(candidate)
        if key in seen:
            continue
        seen.add(key)
        if candidate.exists():
            return candidate.resolve()

    return candidates[0] if candidates else settings.storage_dir / folder
