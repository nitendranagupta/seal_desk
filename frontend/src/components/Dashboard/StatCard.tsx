type Props = {
  label: string;
  value: number | string;
  tone?: "dark" | "light";
};

export function StatCard({ label, value, tone = "light" }: Props) {
  return (
    <div className={tone === "dark" ? "rounded bg-ink p-5 text-paper" : "rounded bg-paper p-5 document-shadow"}>
      <p className="text-sm uppercase tracking-[0.18em] opacity-60">{label}</p>
      <p className="mt-4 font-display text-4xl">{value}</p>
    </div>
  );
}
