export type SignatureData = {
  id: string;
  signature_type: "typed" | "drawn" | "uploaded";
  signature_text: string | null;
  image_data: string | null;
  created_at: string;
};

export type SignatureField = {
  id: string;
  document_id: string;
  signer_id: string | null;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  required: boolean;
  label: string;
  is_rejected: boolean;
  rejection_reason: string | null;
  signature: SignatureData | null;
};

export type SignatureFieldDraft = Omit<SignatureField, "id" | "signature" | "is_rejected" | "rejection_reason">;
