# Database Schema

The MVP uses SQLAlchemy models and defaults to SQLite for local development.

- `users`: account identity and password hash.
- `documents`: uploaded PDF metadata, owner, status, and signed path.
- `signature_fields`: page-relative signing coordinates.
- `document_signers`: invited signer records and status.
- `public_links`: tokenized unauthenticated signing access.
- `signatures`: captured typed/drawn/uploaded signature payloads.
- `audit_logs`: immutable workflow event records.
