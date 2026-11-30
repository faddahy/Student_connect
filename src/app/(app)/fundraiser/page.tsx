import { FundraiserList } from "@/components/fundraiser/FundraiserZone";
import { isSupabaseConfigured } from "@/lib/config";
import { isFounderAccount } from "@/lib/founder";
import { isAdminEmail } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/session";
import { loadFundraisers } from "@/lib/social/load";

export const metadata = { title: "Fundraiser" };
export const dynamic = "force-dynamic";

export default async function FundraiserPage() {
  const session = await requireUser();
  const staff = session.demo
    ? Boolean(session.persona?.admin)
    : isAdminEmail(session.user.email) || isFounderAccount(session.profile ?? {});
  const rows = session.supabase && isSupabaseConfigured()
    ? await loadFundraisers(session.supabase, session.user.id, staff).catch(() => [])
    : [];
  const mine = rows.filter((item) => item.owner.id === session.user.id && item.status === "pending");
  return <FundraiserList campaigns={rows} mine={mine} />;
}
