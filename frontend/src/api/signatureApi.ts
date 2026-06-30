import { api } from "./client";
import type { SignatureField, SignatureFieldDraft } from "../types/signature";

export async function createSignatureField(payload: SignatureFieldDraft) {
  const response = await api.post<SignatureField>("/signatures/fields", payload);
  return response.data;
}

export async function deleteSignatureField(fieldId: string) {
  const response = await api.delete<{ message: string }>(`/signatures/fields/${fieldId}`);
  return response.data;
}

export async function resizeField(fieldId: string, data: { x?: number; y?: number; width?: number; height?: number; label?: string; signer_id?: string | null }) {
  const response = await api.patch<SignatureField>(`/signatures/fields/${fieldId}`, data);
  return response.data;
}

export async function assignFieldToSigner(fieldId: string, signerId: string | null) {
  if (signerId) {
    const response = await api.post<SignatureField>(`/signatures/assign/${fieldId}/${signerId}`);
    return response.data;
  } else {
    const response = await api.patch<SignatureField>(`/signatures/fields/${fieldId}`, { signer_id: null });
    return response.data;
  }
}

export async function finalizeDocument(documentId: string) {
  const response = await api.post<{ message: string }>(`/signatures/finalize/${documentId}`);
  return response.data;
}

export async function submitPublicSignature(
  token: string,
  fieldId: string,
  signatureText: string,
  signatureType: "typed" | "drawn" | "uploaded" = "typed",
  imageData?: string,
) {
  const response = await api.post(`/signatures/public/${token}`, {
    field_id: fieldId,
    signature_type: signatureType,
    signature_text: signatureText,
    image_data: imageData ?? null,
  });
  return response.data;
}

export async function getMyPending() {
  const response = await api.get<Array<{
    document_id: string;
    title: string;
    filename: string;
    status: string;
    created_at: string;
    signer_id: string;
    signer_status: string;
    assigned_fields: Array<{ id: string; page: number; x: number; y: number; width: number; height: number; label: string }>;
  }>>("/signatures/my-pending");
  return response.data;
}

export async function getMySigned() {
  const response = await api.get<Array<{
    document_id: string;
    title: string;
    filename: string;
    status: string;
    created_at: string;
    signed_at: string | null;
  }>>("/signatures/my-signed");
  return response.data;
}

export async function rejectField(fieldId: string, reason: string) {
  const response = await api.post<SignatureField>(`/signatures/reject/${fieldId}`, { message: reason });
  return response.data;
}

export async function unrejectField(fieldId: string) {
  const response = await api.post<SignatureField>(`/signatures/unreject/${fieldId}`);
  return response.data;
}
