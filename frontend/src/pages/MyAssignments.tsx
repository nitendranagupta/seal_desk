import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyPending } from "../api/signatureApi";

type PendingDoc = {
  document_id: string;
  title: string;
  filename: string;
  status: string;
  created_at: string;
  signer_id: string;
  signer_status: string;
  assigned_fields: Array<{ id: string; page: number; label: string }>;
};

export function MyAssignments() {
  const [docs, setDocs] = useState<PendingDoc[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyPending()
      .then(setDocs)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading your assignments...</p>;

  return (
    <section>
      <p className="font-display text-5xl">My Assignments</p>
      <p className="mt-2 text-ink/60">Documents where you are a signer.</p>

      {docs.length === 0 ? (
        <p className="mt-8 rounded bg-paper p-8 text-ink/60">No documents assigned to you.</p>
      ) : (
        <div className="mt-8 space-y-4">
          {docs.map((doc) => (
            <Link
              key={doc.document_id}
              to={`/sign/pending/${doc.document_id}?signer=${doc.signer_id}`}
              className="block rounded bg-paper p-6 document-shadow hover:-translate-y-0.5 transition"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-display text-2xl">{doc.title}</p>
                  <p className="text-sm text-ink/55 mt-1">{doc.filename}</p>
                </div>
                <span className="rounded-full bg-seal/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-seal shrink-0">
                  {doc.signer_status}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-ink/45">Fields to sign</p>
                  <p className="font-medium">{doc.assigned_fields.length}</p>
                </div>
                <div>
                  <p className="text-ink/45">Status</p>
                  <p className="font-medium capitalize">{doc.status.replace("_", " ")}</p>
                </div>
                <div>
                  <p className="text-ink/45">Created</p>
                  <p className="font-medium">{new Date(doc.created_at).toLocaleDateString()}</p>
                </div>
              </div>
              {doc.assigned_fields.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {doc.assigned_fields.map((f) => (
                    <span key={f.id} className="rounded bg-linen px-2 py-1 text-xs text-ink/60">
                      Page {f.page}: {f.label}
                    </span>
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
