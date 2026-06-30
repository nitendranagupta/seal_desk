import { Link } from "react-router-dom";
import type { DocumentRecord } from "../../types/document";

export function DocumentCard({
  document,
  onDelete,
}: {
  document: DocumentRecord;
  onDelete?: (id: string) => void;
}) {
  return (
    <div className="relative rounded bg-paper p-5 document-shadow transition hover:-translate-y-1">
      <Link to={`/documents/${document.id}`} className="block">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-2xl">{document.title}</p>
            <p className="text-sm text-ink/55">{document.filename}</p>
          </div>
          <span className="rounded-full bg-linen px-3 py-1 text-xs uppercase tracking-[0.18em]">{document.status}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm text-ink/65">
          <span>{document.fields.length} fields</span>
          <span>{document.signers.length} signers</span>
        </div>
      </Link>
      {onDelete && (
        <button
          onClick={(e) => {
            e.preventDefault();
            if (confirm(`Delete "${document.title}"?`)) onDelete(document.id);
          }}
          className="absolute top-3 right-3 text-ink/30 hover:text-seal text-sm"
          title="Delete document"
        >
          Delete
        </button>
      )}
    </div>
  );
}
