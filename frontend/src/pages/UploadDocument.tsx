import { ChangeEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { uploadDocument } from "../api/documentApi";

export function UploadDocument() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const document = await uploadDocument(file);
      navigate(`/documents/${document.id}`);
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid min-h-[70vh] place-items-center">
      <label className="w-full max-w-2xl cursor-pointer rounded border border-dashed border-ink/30 bg-paper p-12 text-center document-shadow">
        <p className="font-display text-5xl">{busy ? "Uploading..." : "Drop a PDF into the flow"}</p>
        <p className="mt-4 text-ink/60">Select a PDF to create a draft document.</p>
        {error && <p className="mt-4 rounded border border-seal/30 bg-seal/10 px-4 py-2 text-sm text-seal">{error}</p>}
        <input className="hidden" type="file" accept="application/pdf" onChange={upload} disabled={busy} />
      </label>
    </section>
  );
}
