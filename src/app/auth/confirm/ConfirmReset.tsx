"use client";

import { useActionState, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/AuthShell";
import { FormStatus } from "@/components/FormStatus";
import { completeRecovery, type ConfirmState } from "./actions";

export function ConfirmReset({
  code,
  tokenHash,
  type,
  next,
  errorCode,
  errorDescription,
}: {
  code: string;
  tokenHash: string;
  type: string;
  next: string;
  errorCode: string;
  errorDescription: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ConfirmState, FormData>(completeRecovery, {});
  const [hashError, setHashError] = useState<string>();
  const [working, setWorking] = useState(false);
  const expired = /otp_expired|expired|invalid/i.test(`${errorCode} ${errorDescription}`);

  async function useHash(event: FormEvent) {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const accessToken = hash.get("access_token");
    const refreshToken = hash.get("refresh_token");
    if (!accessToken || !refreshToken) return;
    event.preventDefault();
    setWorking(true);
    const supabase = createClient();
    const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    setWorking(false);
    if (error) {
      setHashError(error.message);
      return;
    }
    router.push("/reset-password");
    router.refresh();
  }

  return (
    <AuthShell title="Continue to reset" subtitle="The link is not used until you press the button.">
      {expired && (
        <p className="mb-4 text-sm text-amber-100">
          The email link was already opened, so Supabase marked it expired. That happens when an email app checks the link before you do.
          Request a new one. After the recovery template in supabase/email/recovery.html is saved in Supabase, the link waits for this button.
        </p>
      )}
      {errorDescription && !expired && <p className="mb-4 text-sm text-amber-100">{errorDescription}</p>}
      <form action={action} className="space-y-4" onSubmit={useHash}>
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type || "recovery"} />
        <input type="hidden" name="next" value={next || "/reset-password"} />
        <FormStatus error={state.error || hashError} />
        <button className="btn-primary w-full" disabled={pending || working}>{pending || working ? "Checking…" : "Continue"}</button>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link href="/forgot-password" className="underline">Request a new link</Link>
      </p>
    </AuthShell>
  );
}
