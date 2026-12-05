import { AuthShell } from "@/components/AuthShell";
import { ResetByCode } from "./ResetByCode";

export const metadata = { title: "Reset password" };

export default function ForgotPage() {
  return (
    <AuthShell title="Reset password">
      <ResetByCode />
    </AuthShell>
  );
}
