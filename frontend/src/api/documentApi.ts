import { api } from "./client";
import type { DocumentRecord, Signer } from "../types/document";

export async function getDocuments() {
  const response = await api.get<DocumentRecord[]>("/docs");
  return response.data;
}

export async function getDocument(id: string) {
  const response = await api.get<DocumentRecord>(`/docs/${id}`);
  return response.data;
}

export async function uploadDocument(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await api.post<DocumentRecord>("/docs/upload", formData);
  return response.data;
}

export async function addSigner(documentId: string, email: string, name?: string) {
  const response = await api.post<Signer>(`/docs/${documentId}/signers`, { email, name });
  return response.data;
}

export async function createPublicLink(documentId: string, signerId: string) {
  const response = await api.post<{ token: string; signer_email: string; expires_at: string }>(
    `/public-links/${documentId}/${signerId}`
  );
  return response.data;
}

export async function deleteDocument(documentId: string) {
  const response = await api.delete<{ message: string }>(`/docs/${documentId}`);
  return response.data;
}

export function getDocumentFileUrl(documentId: string) {
  return `/api/docs/${documentId}/file`;
}

export function getSignedFileUrl(documentId: string) {
  return `/api/docs/${documentId}/signed-file`;
}
