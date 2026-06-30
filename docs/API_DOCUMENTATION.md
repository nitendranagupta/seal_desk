# API Documentation

Base URL: `http://localhost:8000/api`

## Auth

- `POST /auth/register` creates a user.
- `POST /auth/login` returns a JWT bearer token.
- `GET /users/me` returns the active profile.

## Documents

- `POST /docs/upload` uploads a PDF as multipart form data.
- `GET /docs` lists the authenticated user's documents.
- `GET /docs/{document_id}` returns document details.
- `POST /docs/{document_id}/signers` adds a signer.

## Signatures

- `POST /signatures/fields` stores a signature placeholder.
- `GET /signatures/{document_id}` lists fields.
- `POST /signatures/public/{signer_id}` signs a field from a public flow.
- `POST /signatures/finalize/{document_id}` generates the signed PDF.

## Audit

- `GET /audit/{document_id}` returns audit events.
