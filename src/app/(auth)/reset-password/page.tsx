import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/config";
import { AuthShell } from "@/components/AuthShell";
import { ResetForm } from "./ResetForm";

export const metadata = { title: "New password" };
export const dynamic = "force-dynamic";

export default async function ResetPage() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return (
        <AuthShell title="Reset link still waiting" subtitle="The password is not changed until you press Continue on the link.">
          <p className="text-sm text-ink/70">Open the reset email and press Continue. If it says the link expired, request a new one and press Continue before anything else opens it.</p>
          <Link href="/forgot-password" className="btn-primary mt-4 w-full">Request a new link</Link>
        </AuthShell>
      );
    }
  }
  return <ResetForm />;
}
