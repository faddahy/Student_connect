export function FounderBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full bg-black/30 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${className}`}
      style={{ color: "#f6c445" }}
    >
      Founder
    </span>
  );
}

/** A promoted title. The colour is sky, never the founder's gold. */
export function AccountTitle({ title, className = "" }: { title?: string | null; className?: string }) {
  const text = title?.trim();
  if (!text) return null;
  if (text.toLowerCase() === "founder" || text.toLowerCase() === "golden founder") return null;
  return (
    <span className={`inline-flex items-center rounded-full bg-sky-400/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-300 ${className}`}>
      {text}
    </span>
  );
}
