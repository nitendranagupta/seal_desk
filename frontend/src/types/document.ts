import type { SignatureField } from "./signature";

export type Signer = {
  id: string;
  name?: string | null;
  email: string;
  status: string;
  signed_at?: string | null;
};

export type DocumentRecord = {
  id: string;
  title: string;
  filename: string;
  status: string;
  created_at: string;
  updated_at: string;
  signed_path?: string | null;
  signer_id?: string;
  fields: SignatureField[];
  signers: Signer[];
};

export type AuditLog = {
  id: string;
  action: string;
  actor_email?: string | null;
  ip_address?: string | null;
  message: string;
  timestamp: string;
};
