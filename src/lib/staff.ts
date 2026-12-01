import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/supabase/admin";
import { isFounderAccount } from "@/lib/founder";
import { isSupabaseConfigured } from "@/lib/config";

export type StaffAccess = {
  allowed: boolean;
  founder: boolean;
  admin: boolean;
  userId: string | null;
  email: string | null;
};

/** Founder or an admin email. A founder is allowed even when ADMIN_EMAIL does not list them. */
export async function readStaff(): Promise<StaffAccess> {
  if (!isSupabaseConfigured()) {
    return { allowed: true, founder: true, admin: true, userId: null, email: null };
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { allowed: false, founder: false, admin: false, userId: null, email: null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_founder, username, role, email")
    .eq("id", user.id)
    .maybeSingle();
  const founder = isFounderAccount({ ...(profile ?? {}), email: user.email });
  const admin = isAdminEmail(user.email) || profile?.role === "admin";
  return { allowed: founder || admin, founder, admin, userId: user.id, email: user.email ?? null };
}
