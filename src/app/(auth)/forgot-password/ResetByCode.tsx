"use client";

import { useState, type FormEvent } from "react";
import { requestPasswordReset, updatePassword, verifyRecoveryCode } from "../actions";
import { PasswordField } from "@/components/PasswordField";
import { FormStatus } from "@/components/FormStatus";

export function ResetByCode() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const data = new FormData();
    data.set("email", email);
    const result = await requestPasswordReset({}, data);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSent(true);
    setVerified(false);
  }

  async function checkCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const data = new FormData();
    data.set("email", email);
    data.set("code", code);
    const result = await verifyRecoveryCode({}, data);
    setPending(false);
    if (result.error || result.message !== "verified") {
      setVerified(false);
      setError(result.error || "That code is not correct.");
      return;
    }
    setVerified(true);
    setError(undefined);
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verified) return;
    setPending(true);
    setError(undefined);
    const data = new FormData(event.currentTarget);
    const result = await updatePassword({}, data);
    setPending(false);
    if (result?.error) setError(result.error);
  }

  if (!sent) {
    return (
      <form onSubmit={sendCode} className="space-y-4" data-testid="reset-email">
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required className="input" placeholder="you@gmail.com" value={email} onChange={(event) => setEmail(event.target.value)} />
        <FormStatus error={error} />
        <button className="btn-primary w-full" disabled={pending}>Send 6-digit code</button>
      </form>
    );
  }

  return (
    <div className="space-y-4" data-testid="reset-code-screen">
      <form onSubmit={checkCode} className="space-y-4">
        <label className="label" htmlFor="code">6-digit code</label>
        <input
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          className="input tracking-[0.4em]"
          placeholder="000000"
          value={code}
          onChange={(event) => {
            setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
            setVerified(false);
          }}
        />
        <button className="btn-primary w-full" disabled={pending || code.length !== 6}>Continue</button>
      </form>
      <form onSubmit={savePassword} className="space-y-4" data-testid="reset-password-box">
        <label className="label" htmlFor="password">New password</label>
        {verified ? (
          <PasswordField id="password" name="password" minLength={8} autoComplete="new-password" placeholder="At least 8 characters" />
        ) : (
          <input id="password" className="input" type="password" placeholder="Enter the code first" disabled aria-disabled="true" />
        )}
        <FormStatus error={error} message={verified ? "Code accepted. Choose a new password." : undefined} />
        <button className="btn-primary w-full" disabled={!verified || pending}>Save password</button>
      </form>
    </div>
  );
}
