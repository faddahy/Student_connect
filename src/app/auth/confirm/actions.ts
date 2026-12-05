"use server";

import { redirect } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-path";

export type ConfirmState = { error?: string };

function explain(message: string): string {
  if (/code verifier/i.test(message)) {
    return "This link was opened in a different browser from the one that asked for the reset. Request a new link here, or use the recovery email template in supabase/email/recovery.html so the link works in any browser.";
  }
  if (/expired|invalid/i.test(message)) {
    return "This reset link was already opened or it expired. Email apps sometimes open the link before you do. Request a new one, then press Continue on this page. Do not let the link verify itself.";
  }
  return message;
}

/** Runs only after the person presses Continue, so a prefetch cannot consume the token. */
export async function completeRecovery(_prev: ConfirmState, formData: FormData): Promise<ConfirmState> {
  const code = String(formData.get("code") || "");
  const tokenHash = String(formData.get("token_hash") || "");
  const type = (String(formData.get("type") || "recovery") || "recovery") as EmailOtpType;
  const next = safeNext(String(formData.get("next") || "/reset-password"), "/reset-password");
  const allowed = new Set(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);
  if (!allowed.has(type)) return { error: "This link has no token. Request a new reset email." };
  const supabase = await createClient();
  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (error) return { error: explain(error.message) };
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return { error: explain(error.message) };
  } else {
    return { error: "This link has no token. Request a new reset email." };
  }
  redirect(type === "recovery" || next === "/reset-password" ? "/reset-password" : next);
}
