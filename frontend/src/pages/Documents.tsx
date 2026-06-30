import { useEffect, useState } from "react";
import { deleteDocument, getDocuments } from "../api/documentApi";
import { DocumentCard } from "../components/DocumentCard/DocumentCard";
import type { DocumentRecord } from "../types/document";

export function Documents() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      const docs = await getDocuments();
      setDocuments(docs);
    } catch {
      setError("Failed to load documents.");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(id: string) {
    try {
      await deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch {
      alert("Failed to delete document.");
    }
  }

  return (
    <section>
      <div className="flex items-center justify-between">
        <p className="font-display text-5xl">Documents</p>
        <a href="/documents/upload" className="rounded bg-ink px-4 py-2 text-paper text-sm">Upload PDF</a>
      </div>
      {error && <p className="mt-4 rounded border border-seal/30 bg-seal/10 px-4 py-2 text-sm text-seal">{error}</p>}
      <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {documents.map((document) => (
          <DocumentCard key={document.id} document={document} onDelete={handleDelete} />
        ))}
      </div>
      {documents.length === 0 && !error && (
        <p className="mt-8 rounded bg-paper p-8 text-ink/60">No documents yet. Upload your first PDF.</p>
      )}
    </section>
  );
}
