import { redirect } from "next/navigation";
import { ListingForm } from "@/components/marketplace/MarketplaceBoard";
import { requireUser } from "@/lib/session";

export const metadata = { title: "New listing" };
export const dynamic = "force-dynamic";

export default async function NewListingPage() {
  const session = await requireUser();
  const verified = Boolean(session.profile?.blue_tick) && session.profile?.kyc_status === "approved";
  if (!verified) {
    return (
      <main className="px-4">
        <h1 className="text-2xl font-extrabold">Verification required</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink/70">
          Only members with a blue tick and approved verification can list goods. You can still browse the marketplace.
        </p>
      </main>
    );
  }
  if (!session.profile) redirect("/login");
  return <ListingForm userId={session.user.id} />;
}
