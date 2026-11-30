import { MarketplaceBoard } from "@/components/marketplace/MarketplaceBoard";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { loadListings } from "@/lib/social/load";

export const metadata = { title: "Marketplace" };
export const dynamic = "force-dynamic";

export default async function MarketplacePage() {
  const session = await requireUser();
  const verified = Boolean(session.profile?.blue_tick) && session.profile?.kyc_status === "approved";
  const listings = session.supabase && isSupabaseConfigured()
    ? await loadListings(session.supabase).catch(() => [])
    : [];
  return <MarketplaceBoard listings={listings} canSell={verified} />;
}
