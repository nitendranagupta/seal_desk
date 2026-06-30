import type { AuditLog } from "../../types/document";

export function AuditTable({ logs }: { logs: AuditLog[] }) {
  return (
    <div className="overflow-hidden rounded border border-ink/10 bg-paper">
      {logs.map((log) => (
        <div className="grid gap-2 border-b border-ink/10 p-4 text-sm md:grid-cols-[180px_1fr_160px]" key={log.id}>
          <span className="font-medium">{log.action}</span>
          <span>{log.message}</span>
          <span className="text-ink/50">{new Date(log.timestamp).toLocaleString()}</span>
        </div>
      ))}
      {logs.length === 0 && <p className="p-4 text-ink/55">No audit events yet.</p>}
    </div>
  );
}
