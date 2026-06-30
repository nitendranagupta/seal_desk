import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { getMyPending } from "../api/signatureApi";
import { StatCard } from "../components/Dashboard/StatCard";

type DashboardData = {
  total_documents: number;
  pending_signatures: number;
  completed_documents: number;
  rejected_documents: number;
};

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

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [pending, setPending] = useState<PendingDoc[]>([]);

  useEffect(() => {
    api.get<DashboardData>("/dashboard").then((r) => setData(r.data));
    getMyPending().then(setPending).catch(() => {});
  }, []);

  return (
    <section>
      <p className="font-display text-5xl">Document command room</p>
      <p className="mt-2 max-w-2xl text-ink/60">Track drafts, pending signature work, completed files, and rejected flows.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <StatCard label="Total" value={data?.total_documents ?? 0} tone="dark" />
        <StatCard label="Pending" value={data?.pending_signatures ?? 0} />
        <StatCard label="Completed" value={data?.completed_documents ?? 0} />
        <StatCard label="Rejected" value={data?.rejected_documents ?? 0} />
      </div>

      {pending.length > 0 && (
        <div className="mt-10">
          <p className="font-display text-3xl">Pending signatures</p>
          <p className="mt-1 text-ink/55">Documents assigned to you that need your signature.</p>
          <div className="mt-4 space-y-3">
            {pending.map((doc) => (
              <Link
                key={doc.document_id}
                to={`/sign/pending/${doc.document_id}?signer=${doc.signer_id}`}
                className="block rounded bg-paper p-5 document-shadow hover:-translate-y-0.5 transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-xl">{doc.title}</p>
                    <p className="text-sm text-ink/55">{doc.assigned_fields.length} field{doc.assigned_fields.length !== 1 ? "s" : ""} to sign</p>
                  </div>
                  <span className="rounded-full bg-seal/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-seal">{doc.signer_status}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
