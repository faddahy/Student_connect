"use client";
import { useActionState } from "react";
import { updatePassword, type FormState } from "../actions";
import { AuthShell } from "@/components/AuthShell";
import { FormStatus } from "@/components/FormStatus";
import { PasswordField } from "@/components/PasswordField";

export function ResetForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePassword, {});
  return (
    <AuthShell title="Choose a new password">
      <form action={action} className="space-y-4">
        <PasswordField id="password" name="password" minLength={8} autoComplete="new-password" placeholder="New password" />
        <FormStatus error={state.error} />
        <button className="btn-primary w-full" disabled={pending}>Save password</button>
      </form>
    </AuthShell>
  );
}
