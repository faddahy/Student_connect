/** Same-site path only. Rejects protocol-relative, backslash, and encoded slash tricks. */
export function safeNext(value: string, fallback = "/feed"): string {
  const next = value.trim();
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\\\s]/.test(next) || next.includes("://")) return fallback;
  if (/%2f|%5c/i.test(next)) return fallback;
  if (!/^\/[A-Za-z0-9._~!$&'()*+,;=:@/?-]*$/.test(next)) return fallback;
  return next.slice(0, 200);
}
