import { useEffect, useState } from "react";
import { getDocuments } from "../api/documentApi";
import type { DocumentRecord } from "../types/document";

export function useDocuments() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDocuments().then(setDocuments).finally(() => setLoading(false));
  }, []);

  return { documents, loading };
}
