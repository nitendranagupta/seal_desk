from __future__ import annotations

import time
from tempfile import TemporaryDirectory
from pathlib import Path

import fitz
import httpx


BASE_URL = "http://127.0.0.1:8000"


def assert_status(response: httpx.Response, expected: int, label: str) -> dict:
    if response.status_code != expected:
        raise AssertionError(f"{label} expected {expected}, got {response.status_code}: {response.text}")
    if response.content:
        return response.json()
    return {}


def create_sample_pdf(path: Path) -> None:
    pdf = fitz.open()
    page = pdf.new_page(width=612, height=792)
    page.insert_text((72, 100), "Document Signature API Smoke Test", fontsize=18)
    page.insert_text((72, 140), "Please sign below.", fontsize=12)
    pdf.save(path)
    pdf.close()


def main() -> None:
    email = f"owner-{int(time.time())}@example.com"
    signer_email = f"signer-{int(time.time())}@example.com"

    with TemporaryDirectory() as temp_dir, httpx.Client(base_url=BASE_URL, timeout=30.0) as client:
        sample_pdf = Path(temp_dir) / "sample-contract.pdf"
        create_sample_pdf(sample_pdf)

        health = assert_status(client.get("/health"), 200, "health")
        assert health["status"] == "ok"
        print("ok health")

        registered = assert_status(
            client.post("/api/auth/register", json={"name": "Owner User", "email": email, "password": "Password123!"}),
            201,
            "register",
        )
        assert registered["email"] == email
        print("ok auth.register")

        token = assert_status(
            client.post("/api/auth/login", json={"email": email, "password": "Password123!"}),
            200,
            "login",
        )["access_token"]
        client.headers["Authorization"] = f"Bearer {token}"
        print("ok auth.login")

        me = assert_status(client.get("/api/users/me"), 200, "users.me")
        assert me["email"] == email
        print("ok users.me")

        with sample_pdf.open("rb") as file_handle:
            document = assert_status(
                client.post("/api/docs/upload", files={"file": ("sample-contract.pdf", file_handle, "application/pdf")}),
                201,
                "docs.upload",
            )
        document_id = document["id"]
        assert document["status"] == "draft"
        print("ok docs.upload")

        documents = assert_status(client.get("/api/docs"), 200, "docs.list")
        assert any(item["id"] == document_id for item in documents)
        print("ok docs.list")

        detail = assert_status(client.get(f"/api/docs/{document_id}"), 200, "docs.detail")
        assert detail["id"] == document_id
        print("ok docs.detail")

        field = assert_status(
            client.post(
                "/api/signatures/fields",
                json={"document_id": document_id, "page": 1, "x": 120, "y": 600, "width": 180, "height": 60},
            ),
            201,
            "signatures.fields.create",
        )
        print("ok signatures.fields.create")

        fields = assert_status(client.get(f"/api/signatures/{document_id}"), 200, "signatures.fields.list")
        assert fields[0]["id"] == field["id"]
        print("ok signatures.fields.list")

        signer = assert_status(
            client.post(f"/api/docs/{document_id}/signers", json={"email": signer_email, "name": "Signer User"}),
            201,
            "docs.signers.create",
        )
        signer_id = signer["id"]
        print("ok docs.signers.create")

        signers = assert_status(client.get("/api/signers"), 200, "signers.list")
        assert any(item["id"] == signer_id for item in signers)
        print("ok signers.list")

        public_link = assert_status(
            client.post(f"/api/public-links/{document_id}/{signer_id}"),
            201,
            "public_links.create",
        )
        token = public_link["token"]
        print("ok public_links.create")

        public_document = assert_status(client.get(f"/api/public-links/{token}"), 200, "public_links.open")
        assert public_document["id"] == document_id
        assert public_document["signer_id"] == signer_id
        print("ok public_links.open")

        signature = assert_status(
            client.post(
                f"/api/signatures/public/{token}",
                json={"field_id": field["id"], "signature_type": "typed", "signature_text": "Signer User"},
            ),
            201,
            "signatures.public.sign",
        )
        assert signature["signer_id"] == signer_id
        print("ok signatures.public.sign")

        finalized = assert_status(client.post(f"/api/signatures/finalize/{document_id}"), 200, "signatures.finalize")
        assert finalized["message"] == "Document finalized"
        print("ok signatures.finalize")

        audit = assert_status(client.get(f"/api/audit/{document_id}"), 200, "audit.document")
        assert len(audit) >= 5
        print("ok audit.document")

        dashboard = assert_status(client.get("/api/dashboard"), 200, "dashboard")
        assert dashboard["total_documents"] >= 1
        print("ok dashboard")

    print("live api flow passed")


if __name__ == "__main__":
    main()
