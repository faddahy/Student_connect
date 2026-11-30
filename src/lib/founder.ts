import { FOUNDER_USERNAME } from "@/lib/config";

export function isFounderEmail(email?: string | null): boolean {
  const list = (process.env.FOUNDER_EMAIL || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(email) && list.includes(email!.toLowerCase());
}

export function isFounderAccount(input: {
  is_founder?: boolean | null;
  isFounder?: boolean | null;
  username?: string | null;
  role?: string | null;
  email?: string | null;
}): boolean {
  if (input.is_founder || input.isFounder) return true;
  if (input.role === "founder") return true;
  if ((input.username || "").toLowerCase() === FOUNDER_USERNAME) return true;
  return isFounderEmail(input.email);
}
