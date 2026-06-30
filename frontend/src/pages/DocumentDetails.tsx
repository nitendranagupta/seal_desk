import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api/client";
import { addSigner, deleteDocument, getDocument } from "../api/documentApi";
import { assignFieldToSigner, createSignatureField, deleteSignatureField, finalizeDocument, resizeField } from "../api/signatureApi";
import { PDFViewer } from "../components/PDFViewer/PDFStage";
import type { DocumentRecord, Signer } from "../types/document";

const SIGNER_COLORS = ["#395241", "#b88746", "#8f2d36", "#4a6fa5", "#7c5cbf", "#c45d3e"];

function getSignerColor(index: number) {
  return SIGNER_COLORS[index % SIGNER_COLORS.length];
}

export function DocumentDetails() {
  const { id } = useParams();
  const [document, setDocument] = useState<DocumentRecord | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [finalizing, setFinalizing] = useState(false);
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);

  async function refresh() {
    if (!id) return;
    try {
      setDocument(await getDocument(id));
    } catch {
      setError("Failed to load document.");
    }
  }

  async function loadPdf() {
    if (!id) return;
    try {
      const response = await api.get(`/docs/${id}/file`, { responseType: "arraybuffer" });
      setPdfData(response.data);
    } catch {
      setError("Failed to load PDF file.");
    }
  }

  useEffect(() => {
    refresh();
    loadPdf();
  }, [id]);

  async function handleAddField(pageNumber: number, x: number, y: number) {
    if (!document) return;
    try {
      await createSignatureField({
        document_id: document.id,
        page: pageNumber,
        x,
        y,
        width: 180,
        height: 60,
        required: true,
        label: "Sign here",
        signer_id: null,
      });
      refresh();
    } catch {
      setError("Failed to add signature field.");
    }
  }

  async function handleResize(fieldId: string, x: number, y: number, w: number, h: number) {
    try {
      await resizeField(fieldId, { x, y, width: w, height: h });
      setDocument((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          fields: prev.fields.map((f) => f.id === fieldId ? { ...f, x, y, width: w, height: h } : f),
        };
      });
    } catch {
      setError("Failed to resize field.");
    }
  }

  async function handleLabelChange(fieldId: string, label: string) {
    try {
      await resizeField(fieldId, { label });
      setDocument((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          fields: prev.fields.map((f) => f.id === fieldId ? { ...f, label } : f),
        };
      });
    } catch {
      setError("Failed to update label.");
    }
  }

  async function handleDeleteField(fieldId: string) {
    if (!confirm("Remove this signature field?")) return;
    try {
      await deleteSignatureField(fieldId);
      setSelectedFieldId(null);
      refresh();
    } catch {
      setError("Failed to delete signature field.");
    }
  }

  async function handleAssignField(fieldId: string, signerId: string | null) {
    try {
      const updated = await assignFieldToSigner(fieldId, signerId);
      setDocument((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          fields: prev.fields.map((f) => f.id === fieldId ? { ...f, signer_id: updated.signer_id } : f),
        };
      });
    } catch {
      setError("Failed to assign field.");
    }
  }

  async function handleDeleteDocument() {
    if (!document) return;
    if (!confirm(`Delete "${document.title}"? This cannot be undone.`)) return;
    try {
      await deleteDocument(document.id);
      window.location.href = "/documents";
    } catch {
      setError("Failed to delete document.");
    }
  }

  async function submitSigner(event: React.FormEvent) {
    event.preventDefault();
    if (!document) return;
    try {
      await addSigner(document.id, email);
      setEmail("");
      refresh();
    } catch {
      setError("Failed to add signer.");
    }
  }

  async function handleFinalize() {
    if (!document) return;
    if (!confirm("Generate the final signed PDF?")) return;
    setFinalizing(true);
    setError("");
    try {
      await finalizeDocument(document.id);
      await refresh();
      // Fetch and download the signed PDF without swapping the viewer
      const response = await api.get(`/docs/${document.id}/signed-file`, { responseType: "arraybuffer" });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = window.document.createElement("a");
      a.href = url;
      a.download = `${document.title.replace(/\.pdf$/i, "")}_signed.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Failed to finalize document.");
    } finally {
      setFinalizing(false);
    }
  }

  async function handleDownloadSigned() {
    if (!document || !document.signed_path) return;
    try {
      const response = await api.get(`/docs/${document.id}/signed-file`, { responseType: "blob" });
      const url = window.URL.createObjectURL(response.data);
      const a = window.document.createElement("a");
      a.href = url;
      a.download = `${document.title.replace(/\.pdf$/i, "")}_signed.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Failed to download signed PDF.");
    }
  }

  if (!document) return <p>Loading document...</p>;

  const signerColorMap: Record<string, string> = {};
  document.signers.forEach((s, i) => { signerColorMap[s.id] = getSignerColor(i); });

  const selectedField = document.fields.find((f) => f.id === selectedFieldId);
  const assignedSignerOfSelected = selectedField?.signer_id
    ? document.signers.find((s) => s.id === selectedField.signer_id)
    : null;

  return (
    <section className="grid gap-8 xl:grid-cols-[1fr_420px]">
      <div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-5xl">{document.title}</p>
            <p className="mt-2 text-ink/60">Status: {document.status}</p>
          </div>
          <button onClick={handleDeleteDocument} className="rounded border border-seal/30 px-3 py-2 text-sm text-seal hover:bg-seal/10 whitespace-nowrap">
            Delete document
          </button>
        </div>
        {error && <p className="mt-4 rounded border border-seal/30 bg-seal/10 px-4 py-2 text-sm text-seal">{error}</p>}

        <p className="mt-3 text-sm text-ink/45">Click "+ Add field" below each page. Click a field to select it, then assign a signer from the right panel.</p>

        <div className="mt-4">
          {pdfData ? (
            <PDFViewer
              fileUrl={pdfData}
              fields={document.fields}
              fieldColors={signerColorMap}
              selectedFieldId={selectedFieldId}
              onSelectField={setSelectedFieldId}
              onAddField={handleAddField}
              onDeleteField={handleDeleteField}
              onResize={handleResize}
              onLabelChange={handleLabelChange}
            />
          ) : (
            <p className="p-10 text-center text-ink/50">Loading PDF...</p>
          )}
        </div>

        {document.signed_path && (
          <button onClick={handleDownloadSigned} className="mt-4 inline-flex items-center gap-2 rounded bg-ink px-5 py-3 text-paper hover:bg-ink/90">
            Download signed PDF
          </button>
        )}
      </div>

      <aside className="space-y-5">
        {/* Assign selected field */}
        {selectedField && (
          <div className="rounded bg-paper p-5 document-shadow">
            <p className="font-display text-lg">Assign field</p>
            <p className="mt-1 text-sm text-ink/55">{selectedField.label} (page {selectedField.page})</p>
            <div className="mt-3 space-y-2">
              {document.signers.map((signer) => (
                <button
                  key={signer.id}
                  onClick={() => handleAssignField(selectedField.id, signer.id)}
                  className={`w-full text-left rounded border px-3 py-2 text-sm transition ${selectedField.signer_id === signer.id ? "border-ink bg-ink text-paper" : "border-ink/15 hover:bg-ink/5"}`}
                >
                  <span className="inline-block w-3 h-3 rounded-full mr-2" style={{ backgroundColor: signerColorMap[signer.id] }} />
                  {signer.email}
                </button>
              ))}
              {selectedField.signer_id && (
                <button
                  onClick={() => handleAssignField(selectedField.id, null)}
                  className="w-full text-left rounded border border-seal/30 px-3 py-2 text-sm text-seal hover:bg-seal/10"
                >
                  Unassign
                </button>
              )}
            </div>
          </div>
        )}

        {/* Signers */}
        <div className="rounded bg-paper p-5 document-shadow">
          <p className="font-display text-2xl">Signers</p>
          <form onSubmit={submitSigner} className="mt-4 flex gap-2">
            <input value={email} onChange={(e) => setEmail(e.target.value)} className="min-w-0 flex-1 rounded border border-ink/15 px-3 py-2" placeholder="signer@email.com" />
            <button className="rounded bg-ink px-4 py-2 text-paper">Add</button>
          </form>
          <div className="mt-4 space-y-3">
            {document.signers.map((signer, i) => {
              const fieldCount = document.fields.filter((f) => f.signer_id === signer.id).length;
              return (
                <div key={signer.id} className="rounded border border-ink/10 p-3">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: getSignerColor(i) }} />
                    <p className="font-medium">{signer.email}</p>
                  </div>
                  <p className="text-sm text-ink/55 mt-1">
                    {signer.status} — {fieldCount} field{fieldCount !== 1 ? "s" : ""} assigned
                  </p>
                  {document.fields.filter((f) => f.signer_id === signer.id && f.is_rejected).map((f, fi, arr) => {
                    const fieldNum = document.fields.findIndex((df) => df.id === f.id) + 1;
                    return (
                      <p key={f.id} className="mt-1 rounded bg-seal/5 px-2 py-1 text-xs text-seal">
                        Field #{fieldNum}: {f.rejection_reason}
                      </p>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        <button onClick={handleFinalize} disabled={finalizing} className="w-full rounded bg-seal px-5 py-3 text-paper disabled:opacity-50">
          {finalizing ? "Generating..." : "Generate signed PDF"}
        </button>
      </aside>
    </section>
  );
}
