import { api } from "./client";
import type { AuditLog } from "../types/document";

export async function getAuditLogs(documentId: string) {
  const response = await api.get<AuditLog[]>(`/audit/${documentId}`);
  return response.data;
}
