import { APP_NAME } from "@/lib/config";

const PURPLE = "#e4ccff";
const GLOW = "0 0 12px rgba(210, 170, 255, 0.95), 0 1px 0 rgba(255, 255, 255, 0.45)";

/** Purple letters are lightened so they stay readable on the navy header. The key stays gold. */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`inline-flex items-end font-black leading-none tracking-tight ${small ? "text-[1.65rem]" : "text-4xl"}`} aria-label={APP_NAME}>
      <span style={{ color: PURPLE, textShadow: GLOW }}>Luc</span>
      <KeyMark className={small ? "mx-px h-7 w-[1.05rem]" : "mx-0.5 h-11 w-7"} />
      <span style={{ color: PURPLE, textShadow: GLOW }}>ey</span>
    </span>
  );
}

function KeyMark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 64 140" className={className} aria-hidden>
      <circle cx="32" cy="28" r="18" fill="none" stroke="#f6c445" strokeWidth="10" />
      <path fill="#f6c445" d="M26 46h12v34h14v10H38v8h12v10H38v18H26V46z" />
    </svg>
  );
}
