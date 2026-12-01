import Link from "next/link";
import { notFound } from "next/navigation";
import { ContributionPanel, SponsorshipNotice } from "@/components/fundraiser/FundraiserZone";
import { isSupabaseConfigured } from "@/lib/config";
import { naira } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { loadFinance, loadFundraisers } from "@/lib/social/load";
import { isAdminEmail } from "@/lib/supabase/admin";
import { isFounderAccount } from "@/lib/founder";

export const dynamic = "force-dynamic";

export default async function FundraiserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireUser();
  if (!session.supabase || !isSupabaseConfigured()) {
    return (
      <main className="px-4">
        <h1 className="text-2xl font-extrabold">Fundraiser</h1>
        <p className="mt-2 text-sm text-ink/60">Connect Supabase to review and fund real campaigns.</p>
        <div className="mt-3"><SponsorshipNotice /></div>
      </main>
    );
  }
  const staff = isAdminEmail(session.user.email) || isFounderAccount(session.profile ?? {});
  const rows = await loadFundraisers(session.supabase, session.user.id, staff);
  const item = rows.find((row) => row.id === id);
  if (!item) notFound();
  if (item.status === "pending" && item.owner.id !== session.user.id && !staff) notFound();
  const finance = await loadFinance(session.supabase);
  const progress = Math.min(100, Math.round((item.fundedNgn / Math.max(item.targetNgn, 1)) * 100));
  return (
    <main className="px-4">
      <Link href="/fundraiser" className="text-sm font-semibold text-brand-200">Fundraiser Zone</Link>
      <h1 className="mt-3 text-2xl font-extrabold">{item.title}</h1>
      <p className="mt-1 text-sm text-ink/50">@{item.owner.username} · {item.status} · {item.referenceCode}</p>
      {item.images && item.images.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {item.images.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" loading="lazy" decoding="async" className="aspect-video w-full rounded-2xl object-cover" />
          ))}
        </div>
      )}
      <p className="mt-3 text-sm leading-relaxed text-ink/80">{item.plan}</p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-amber-300" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-2 text-sm">{naira(item.fundedNgn)} of {naira(item.targetNgn)}</p>
      <h2 className="mt-4 font-bold">What Luckey would sponsor</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/75">
        {item.needs.map((need) => <li key={need.id}>{need.quantity} × {need.label}</li>)}
      </ul>
      <div className="mt-4"><SponsorshipNotice /></div>
      {item.status === "approved" && (
        <ContributionPanel
          fundraiserId={item.id}
          userId={session.user.id}
          reference={item.referenceCode}
          bankName={finance.bankName}
          accountName={finance.accountName}
          accountNumber={finance.accountNumber}
          instructions={finance.instructions}
        />
      )}
    </main>
  );
}
