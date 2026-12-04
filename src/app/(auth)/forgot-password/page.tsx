import { AuthShell } from "@/components/AuthShell";
import { ResetByCode } from "./ResetByCode";

export const metadata = { title: "Reset password" };

export default function ForgotPage() {
  return (
    <AuthShell title="Reset password" subtitle="We'll email a 6-digit code. The new password stays closed until that code is correct.">
      <ResetByCode />
    </AuthShell>
  );
}
