import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { resizeField, submitPublicSignature } from "../api/signatureApi";
import { PDFViewer } from "../components/PDFViewer/PDFStage";
import { SignaturePad } from "../components/SignaturePad/SignaturePad";
import type { DocumentRecord } from "../types/document";
import type { SignatureField } from "../types/signature";

export function SignDocument() {
  const { token, documentId } = useParams();
  const [searchParams] = useSearchParams();
  const signerId = searchParams.get("signer");
  const isPending = !!documentId;
  const [document, setDocument] = useState<DocumentRecord | null>(null);
  const [error, setError] = useState("");
  const [selectedField, setSelectedField] = useState<SignatureField | null>(null);
  const [signedFieldIds, setSignedFieldIds] = useState<Set<string>>(new Set());
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const onPreviewChange = useCallback((base64: string | null) => setPreviewImage(base64), []);

  useEffect(() => {
    setPreviewImage(null);
  }, [selectedField?.id]);

  useEffect(() => {
    const loadDoc = isPending
      ? api.get<DocumentRecord>(`/docs/${documentId}/signer-view`)
      : api.get<DocumentRecord>(`/public-links/${token}`);
    const loadPdf = isPending
      ? api.get(`/docs/${documentId}/file`, { responseType: "arraybuffer" })
      : api.get(`/public-links/${token}/file`, { responseType: "arraybuffer" });

    loadDoc.then((r) => {
      const doc = r.data;
      setDocument(doc);
      const signed = new Set<string>();
      for (const f of doc.fields) {
        if (f.signature) signed.add(f.id);
      }
      setSignedFieldIds(signed);
      if (isPending && signerId) {
        const next = doc.fields.find((f) => f.signer_id === signerId && !f.signature);
        if (next) setSelectedField(next);
      } else if (!isPending && doc.fields.length > 0) {
        setSelectedField(doc.fields[0]);
      }
    }).catch(() => setError("Document not found."));
    loadPdf.then((r) => setPdfData(r.data)).catch(() => setError("Failed to load PDF."));
  }, [token, documentId, signerId, isPending]);

  async function handleResize(fieldId: string, x: number, y: number, w: number, h: number) {
    try {
      await resizeField(fieldId, { x, y, width: w, height: h });
      setDocument((prev) => {
        if (!prev) return prev;
        return { ...prev, fields: prev.fields.map((f) => f.id === fieldId ? { ...f, x, y, width: w, height: h } : f) };
      });
    } catch {
      setError("Failed to resize field.");
    }
  }

  async function submit(signatureText: string, signatureType: "typed" | "drawn" | "uploaded", imageData?: string) {
    if (!selectedField) return;
    try {
      if (isPending) {
        await api.post("/signatures/self", {
          field_id: selectedField.id,
          signature_type: signatureType,
          signature_text: signatureText,
          image_data: imageData ?? null,
        });
      } else if (token) {
        await submitPublicSignature(token, selectedField.id, signatureText, signatureType, imageData);
      }
      // Update UI immediately
      const newSigned = new Set(signedFieldIds);
      newSigned.add(selectedField.id);
      setSignedFieldIds(newSigned);
      setDocument((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          fields: prev.fields.map((f) =>
            f.id === selectedField.id
              ? { ...f, signature: { id: "saved", signature_type: signatureType, signature_text: signatureText, image_data: imageData ?? null, created_at: new Date().toISOString() } }
              : f
          ),
        };
      });
      // Move to next unsigned field for this signer
      if (isPending && signerId) {
        const next = document?.fields.find((f) => f.signer_id === signerId && !newSigned.has(f.id));
        if (next) setSelectedField(next);
        else setSelectedField(null);
      } else {
        const remaining = document?.fields.filter((f) => !newSigned.has(f.id));
        if (remaining && remaining.length > 0) setSelectedField(remaining[0]);
        else setSelectedField(null);
      }
    } catch {
      setError("Failed to save signature.");
    }
  }

  if (!document) return <p className="p-10">Loading document...</p>;

  const signers = document.signers;
  const signerColorMap: Record<string, string> = {};
  const signerNameMap: Record<string, string> = {};
  const colors = ["#395241", "#b88746", "#8f2d36", "#4a6fa5", "#7c5cbf", "#c45d3e"];
  signers.forEach((s, i) => {
    signerColorMap[s.id] = colors[i % colors.length];
    signerNameMap[s.id] = s.name || s.email.split("@")[0];
  });

  return (
    <main className="grid min-h-screen gap-8 p-6 lg:grid-cols-[1fr_400px]">
      <section>
        <p className="font-display text-5xl">{document.title}</p>
        {error && <p className="mt-4 rounded border border-seal/30 bg-seal/10 px-4 py-2 text-sm text-seal">{error}</p>}
        {document.fields.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {document.fields.map((field, index) => {
              const isSigned = signedFieldIds.has(field.id) || !!field.signature;
              const isMine = field.signer_id === signerId;
              return (
                <button
                  key={field.id}
                  onClick={() => setSelectedField(field)}
                  className={`rounded px-3 py-1 text-sm border transition ${
                    selectedField?.id === field.id ? "bg-ink text-paper border-ink" :
                    isSigned ? "bg-moss/10 text-moss border-moss/30" :
                    isMine ? "bg-linen text-ink border-ink/20" :
                    "bg-linen/60 text-ink/50 border-ink/5"
                  }`}
                  title={isMine ? "Your field" : (field.signer_id ? "Other signer" : "Unassigned")}
                >
                  {isSigned ? "✓" : `Field ${index + 1}`}
                </button>
              );
            })}
          </div>
        )}
        {signers.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink/50">
            {signers.map((s) => (
              <span key={s.id} className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: signerColorMap[s.id] }} />
                {signerNameMap[s.id]}
                {s.id === signerId && " (you)"}
              </span>
            ))}
          </div>
        )}
        <div className="mt-4">
          {pdfData ? (
            <PDFViewer
              fileUrl={pdfData}
              fields={document.fields}
              selectedFieldId={selectedField?.id ?? null}
              previewImageBase64={previewImage}
              onResize={handleResize}
            />
          ) : (
            <p className="p-10 text-center text-ink/50">Loading PDF...</p>
          )}
        </div>
      </section>
      <aside className="self-center">
        {selectedField && !signedFieldIds.has(selectedField.id) && selectedField.signer_id === signerId ? (
          <SignaturePad key={selectedField.id} onSubmit={submit} onPreviewChange={onPreviewChange} fieldWidth={selectedField.width} fieldHeight={selectedField.height} />
        ) : selectedField && selectedField.signer_id !== signerId ? (
          <div className="rounded bg-paper p-5 document-shadow">
            <p className="font-display text-lg">Not your field</p>
            <p className="mt-1 text-ink/60 text-sm">This field is assigned to another signer.</p>
          </div>
        ) : (
          <div className="rounded bg-paper p-5 document-shadow">
            <p className="font-display text-2xl">All your fields signed!</p>
            <p className="mt-1 text-ink/60 text-sm">Your signatures have been saved.</p>
          </div>
        )}
      </aside>
    </main>
  );
}
