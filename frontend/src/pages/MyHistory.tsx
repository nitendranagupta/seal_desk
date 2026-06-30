import { useEffect, useState } from "react";
import { getMySigned } from "../api/signatureApi";

type SignedDoc = {
  document_id: string;
  title: string;
  filename: string;
  status: string;
  created_at: string;
  signed_at: string | null;
};

export function MyHistory() {
  const [docs, setDocs] = useState<SignedDoc[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMySigned()
      .then(setDocs)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading signed documents...</p>;

  return (
    <section>
      <p className="font-display text-5xl">Signed History</p>
      <p className="mt-2 text-ink/60">Documents you have already signed.</p>

      {docs.length === 0 ? (
        <p className="mt-8 rounded bg-paper p-8 text-ink/60">You haven't signed any documents yet.</p>
      ) : (
        <div className="mt-8 space-y-4">
          {docs.map((doc) => (
            <div
              key={doc.document_id}
              className="block rounded bg-paper p-6 document-shadow"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-display text-2xl">{doc.title}</p>
                  <p className="text-sm text-ink/55 mt-1">{doc.filename}</p>
                </div>
                <span className="rounded-full bg-moss/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-moss shrink-0">
                  signed
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-ink/45">Signed</p>
                  <p className="font-medium">{doc.signed_at ? new Date(doc.signed_at).toLocaleString() : "-"}</p>
                </div>
                <div>
                  <p className="text-ink/45">Document status</p>
                  <p className="font-medium capitalize">{doc.status.replace("_", " ")}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
