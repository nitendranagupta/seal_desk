import base64
import io
import logging
import re
import sys
import tempfile
from pathlib import Path
from shutil import copyfile

from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models.document import Document
from app.models.signature import Signature
from app.models.signature_field import SignatureField
from app.services.storage_service import resolve_upload_path

logger = logging.getLogger(__name__)
logger.setLevel(logging.DEBUG)
if not logger.handlers:
    _handler = logging.StreamHandler(sys.stderr)
    _handler.setLevel(logging.DEBUG)
    logger.addHandler(_handler)

_BASE64_DATA_URL_RE = re.compile(r"^data:image/\w+;base64,")
def _decode_image_data(image_data: str | None) -> bytes | None:
    if not image_data:
        return None
    clean = image_data.strip()
    clean = _BASE64_DATA_URL_RE.sub("", clean)
    try:
        return base64.b64decode(clean, validate=True)
    except Exception:
        try:
            return base64.b64decode(clean, validate=False)
        except Exception:
            return None


_CURSIVE_FONT_PATHS = [
    "C:/Windows/Fonts/segoesc.ttf",
    "C:/Windows/Fonts/Inkfree.ttf",
    "C:/Windows/Fonts/Gabriola.ttf",
]


def _render_text_to_png(text: str, w: float, h: float) -> bytes | None:
    """Render text to a PNG image using a cursive font from the system."""
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        return None

    fw = max(1, int(round(w)))
    fh = max(1, int(round(h)))
    img = Image.new("RGBA", (fw, fh), (255, 255, 255, 255))
    draw = ImageDraw.Draw(img)

    font = None
    for fp in _CURSIVE_FONT_PATHS:
        if Path(fp).exists():
            try:
                font = ImageFont.truetype(fp, size=max(8, int(round(fh * 0.95))))
                break
            except Exception:
                continue

    if font is None:
        return None

    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    tx = (fw - tw) / 2 - bbox[0]
    ty = (fh - th) / 2 - bbox[1]
    draw.text((tx, ty), text, font=font, fill=(25, 34, 31))

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def finalize_pdf(document: Document, db: Session | None = None) -> str:
    logger.info("=== FINALIZE_PDF CALLED for document %s ===", document.id)
    logger.info("document.original_path = %s", document.original_path)
    logger.info("document.filename = %s", document.filename)
    logger.info("document.signed_path (previous) = %s", document.signed_path)
    logger.info("document.status = %s", document.status)

    original_path = resolve_upload_path(document.original_path, "originals", document.filename)
    logger.info("Resolved original path = %s (exists=%s)", original_path, original_path.exists())
    if not original_path.exists():
        raise FileNotFoundError(
            f"Original PDF not found: {original_path} "
            f"(from stored path: {document.original_path})"
        )

    signed_dir = original_path.parent.parent / "signed"
    signed_dir.mkdir(parents=True, exist_ok=True)
    output_path = signed_dir / f"{Path(document.filename).stem}_signed.pdf"
    logger.info("Output path = %s", output_path)

    try:
        import fitz
    except ImportError:
        logger.warning("PyMuPDF (fitz) not available — copying original as signed PDF")
        copyfile(str(original_path), str(output_path))
        return str(output_path)

    own_session = False
    if db is None:
        db = SessionLocal()
        own_session = True

    try:
        doc = (
            db.query(Document)
            .options(
                joinedload(Document.fields).joinedload(SignatureField.signatures)
            )
            .filter(Document.id == document.id)
            .first()
        )

        if not doc:
            raise RuntimeError(f"Document {document.id} not found in database")

        logger.info("Found document in DB: %d fields loaded", len(doc.fields))

        pdf = fitz.open(str(original_path))
        logger.info("PDF opened: %d pages", pdf.page_count)
        fields_processed = 0

        for field in doc.fields:
            sigs = list(field.signatures)
            if not sigs:
                sigs = (
                    db.query(Signature)
                    .filter(Signature.field_id == field.id)
                    .all()
                )
            logger.info(
                "Field %s (page %s, pos=(%.0f,%.0f), size=(%.0f,%.0f)): %d signatures",
                field.id, field.page, field.x, field.y, field.width, field.height,
                len(sigs),
            )
            if not sigs:
                continue

            sig = sigs[0]
            import sys as _sys
            _sys.stderr.write(
                "FINALIZE_DEBUG: sig=%s type=%s text=%s img_len=%s\n"
                % (sig.id[:8], sig.signature_type, sig.signature_text,
                   len(sig.image_data) if sig.image_data else 0)
            )
            _sys.stderr.write(
                "FINALIZE_DEBUG: img_data[:60]=%s\n"
                % (sig.image_data[:60] if sig.image_data else "NONE")
            )
            logger.info(
                "  Signature type=%s, text=%s, has_image=%s",
                sig.signature_type, sig.signature_text, bool(sig.image_data),
            )

            try:
                page = pdf[field.page - 1]
            except IndexError:
                logger.warning(
                    "Field %s page %d out of range (doc has %d pages) — skipped",
                    field.id, field.page, pdf.page_count,
                )
                continue

            page_rect = page.rect
            scale = page_rect.width / 660.0

            x = max(0, min(field.x * scale, page_rect.width))
            y = max(0, min(field.y * scale, page_rect.height))
            w = max(5, min(field.width * scale, page_rect.width - x))
            h = max(5, min(field.height * scale, page_rect.height - y))
            rect = fitz.Rect(x, y, x + w, y + h)

            is_image = sig.signature_type in ("drawn", "uploaded") or bool(sig.image_data)
            img_bytes = _decode_image_data(sig.image_data) if is_image else None

            if is_image and img_bytes:
                try:
                    page.insert_image(rect, stream=img_bytes, keep_proportion=True)
                    fields_processed += 1
                except Exception:
                    logger.exception(
                        "Image insert with stream failed for field %s, trying filename fallback",
                        field.id,
                    )
                    tmp_path = None
                    try:
                        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
                            tmp.write(img_bytes)
                            tmp_path = tmp.name
                        page.insert_image(rect, filename=tmp_path, keep_proportion=True)
                        fields_processed += 1
                    except Exception:
                        logger.exception(
                            "Image insert via filename also failed for field %s",
                            field.id,
                        )
                        label = sig.signature_text or "Signed"
                        fontsize = max(10, min(w, h) * 0.5)
                        page.insert_textbox(
                            rect, label, fontsize=fontsize, color=(0, 0, 0), align=1
                        )
                        fields_processed += 1
                    finally:
                        if tmp_path:
                            Path(tmp_path).unlink(missing_ok=True)
            else:
                label = sig.signature_text or "Signed"
                if sig.signature_type == "typed":
                    _img_data = _render_text_to_png(label, w, h)
                    if _img_data:
                        try:
                            page.insert_image(rect, stream=_img_data, keep_proportion=True)
                            fields_processed += 1
                        except Exception:
                            logger.exception(
                                "Failed to insert rendered-text image for field %s", field.id
                            )
                            fontsize = max(10, min(w, h) * 0.5)
                            page.insert_textbox(
                                rect, label, fontsize=fontsize, color=(0, 0, 0), align=1
                            )
                            fields_processed += 1
                        continue
                fontsize = max(10, min(w, h) * 0.5)
                page.insert_textbox(
                    rect, label, fontsize=fontsize, color=(0, 0, 0), align=1
                )
                fields_processed += 1

        if fields_processed == 0:
            logger.warning(
                "No signature fields processed for document %s — output is unsigned",
                document.id,
            )
            pdf.close()
            copyfile(str(original_path), str(output_path))
            return str(output_path)

        pdf.save(str(output_path), garbage=4, deflate=True)
        pdf.close()

        if not output_path.exists() or output_path.stat().st_size == 0:
            raise RuntimeError(f"Signed PDF not saved correctly: {output_path}")

        logger.info(
            "Document %s finalized: %d field(s) processed → %s",
            document.id, fields_processed, output_path,
        )
        return str(output_path)

    except Exception:
        logger.exception("Fatal error finalizing document %s", document.id)
        raise
    finally:
        if own_session:
            db.close()
