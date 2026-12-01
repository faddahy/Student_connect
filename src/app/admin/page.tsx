import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured, REPORT_REASONS } from "@/lib/config";
import { readStaff } from "@/lib/staff";
import { AdminConsole } from "@/components/social/AdminConsole";
import { FinanceForm, FounderAdForm, FundraiserAdmin } from "@/components/social/FounderTools";
import {
  awardPrivileges,
  banUser,
  removeComment,
  removePost,
  reviewKyc,
  reviewTransfer,
  reviewWithdrawal,
  sendAnnouncement,
  setAccountTitle,
  setComplaintStatus,
  setContentReportStatus,
  setReportStatus,
  unbanUser,
} from "./actions";
import type { LiveFundraiser } from "@/lib/social/types";

export const metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

type Person = {
  id: string;
  email: string | null;
  username: string | null;
  display_name: string | null;
  photos: string[] | null;
  is_banned: boolean | null;
  bio: string | null;
  onboarded: boolean | null;
  blue_tick: boolean | null;
  premium_plan: string | null;
  account_title: string | null;
  kyc_status: string | null;
};

const PERSON_COLUMNS = "id,email,username,display_name,photos,is_banned,bio,onboarded,blue_tick,premium_plan,account_title,kyc_status";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  if (!isSupabaseConfigured()) return <AdminConsole />;
  const staff = await readStaff();
  if (!staff.allowed) notFound();

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (error) {
    return (
      <Shell>
        <p className="card text-sm">Admin is open for this founder account. The service role key is missing, so the queues cannot load yet. {error instanceof Error ? error.message : ""}</p>
      </Shell>
    );
  }

  const params = await searchParams;
  const tab = params.tab === "all" ? "all" : "open";
  const q = (params.q || "").trim().slice(0, 80);

  let reportQuery = admin.from("reports").select("id,reporter,reported,reason,details,status,created_at").order("created_at", { ascending: false }).limit(100);
  if (tab === "open") reportQuery = reportQuery.eq("status", "open");

  const [reports, contentReports, complaints, kyc, transfers, withdrawals, users, onboarded, matchCount, banned, pendingFundraisers, financeRow, receipts, directory] = await Promise.all([
    reportQuery,
    admin.from("content_reports").select("id,reporter,target_type,target_id,reason,details,status,created_at").order("created_at", { ascending: false }).limit(80),
    admin.from("complaints").select("id,user_id,body,status,created_at").order("created_at", { ascending: false }).limit(80),
    admin.from("kyc_submissions").select("id,user_id,audience,selfie_path,document_path,status,created_at").order("created_at", { ascending: false }).limit(40),
    admin.from("bank_transfers").select("id,user_id,region,plan,amount,currency,reference,receipt_path,status,created_at").order("created_at", { ascending: false }).limit(40),
    admin.from("withdrawal_requests").select("id,user_id,region,amount,currency,status,created_at").order("created_at", { ascending: false }).limit(40),
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("onboarded", true),
    admin.from("matches").select("id", { count: "exact", head: true }),
    admin.from("profiles").select(PERSON_COLUMNS).eq("is_banned", true).limit(100),
    admin.from("fundraisers").select("id, owner_id, title, plan, target_ngn, funded_ngn, status, reference_code, created_at").eq("status", "pending"),
    admin.from("platform_finance").select("bank_name, account_name, account_number, instructions").eq("id", 1).maybeSingle(),
    admin.from("fundraiser_contributions").select("id, fundraiser_id, amount_ngn, message, status").eq("status", "pending"),
    q
      ? admin.from("profiles").select(PERSON_COLUMNS).or(`username.ilike.%${q.replace(/[%_,]/g, "")}%,email.ilike.%${q.replace(/[%_,]/g, "")}%`).limit(30)
      : Promise.resolve({ data: [] as Person[], error: null }),
  ]);

  const ids = new Set<string>();
  for (const row of reports.data ?? []) {
    ids.add(row.reporter as string);
    ids.add(row.reported as string);
  }
  for (const row of contentReports.data ?? []) ids.add(row.reporter as string);
  for (const row of complaints.data ?? []) ids.add(row.user_id as string);
  for (const row of kyc.data ?? []) ids.add(row.user_id as string);
  for (const row of transfers.data ?? []) ids.add(row.user_id as string);
  for (const row of withdrawals.data ?? []) ids.add(row.user_id as string);
  const { data: people } = ids.size
    ? await admin.from("profiles").select(PERSON_COLUMNS).in("id", [...ids])
    : { data: [] as Person[] };
  const byId = new Map(((people ?? []) as Person[]).map((person) => [person.id, person]));
  const label = (id: string) => {
    const person = byId.get(id);
    if (!person) return "Unknown account";
    return person.username ? `@${person.username}` : person.email || "No username yet";
  };
  const reasonLabel = (reason: string) => REPORT_REASONS.find((item) => item.value === reason)?.label ?? reason;

  const phaseError = [pendingFundraisers.error?.message, financeRow.error?.message, receipts.error?.message].filter(Boolean).join(" ");
  const needQuery = pendingFundraisers.data?.length
    ? await admin.from("fundraiser_needs").select("id, fundraiser_id, label, quantity, estimated_ngn").in("fundraiser_id", pendingFundraisers.data.map((row) => row.id))
    : { data: [] as { id: string; fundraiser_id: string; label: string; quantity: number; estimated_ngn: number | null }[] };
  const pending: LiveFundraiser[] = (pendingFundraisers.data ?? []).map((row) => {
    const owner = byId.get(row.owner_id as string);
    return {
      id: row.id as string,
      title: row.title as string,
      plan: row.plan as string,
      targetNgn: Number(row.target_ngn),
      fundedNgn: Number(row.funded_ngn),
      status: row.status as string,
      referenceCode: row.reference_code as string,
      createdAt: row.created_at as string,
      owner: {
        id: row.owner_id as string,
        username: owner?.username || "",
        displayName: owner?.display_name || owner?.username || "No username yet",
        bio: owner?.bio || "",
        photo: null,
        blueTick: Boolean(owner?.blue_tick),
        founder: false,
      },
      needs: (needQuery.data ?? []).filter((need) => need.fundraiser_id === row.id).map((need) => ({
        id: need.id,
        label: need.label,
        quantity: need.quantity,
        estimatedNgn: need.estimated_ngn === null ? null : Number(need.estimated_ngn),
      })),
    };
  });
  const finance = {
    bank_name: (financeRow.data?.bank_name as string) || "Luckey Finance",
    account_name: (financeRow.data?.account_name as string) || "Luckey Sponsorship",
    account_number: (financeRow.data?.account_number as string) || "0000000000",
    instructions: (financeRow.data?.instructions as string) || "Use the campaign reference as the transfer description.",
  };

  return (
    <Shell>
      <p className="text-sm text-ink/60">{staff.founder ? "Founder" : "Admin"} · {staff.email}</p>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {[["Sign-ups", users.count], ["Profiles", onboarded.count], ["Matches", matchCount.count]].map(([key, value]) => (
          <div key={key as string} className="card text-center"><p className="text-2xl font-black">{value ?? 0}</p><p className="text-xs text-ink/50">{key}</p></div>
        ))}
      </div>

      <section className="mt-8" id="directory">
        <h2 className="text-lg font-bold">User directory</h2>
        <p className="mt-1 text-sm text-ink/55">Search by username or email. Accounts that have not finished onboarding are included.</p>
        <form className="mt-3 flex gap-2" action="/admin">
          <input className="input" name="q" defaultValue={q} placeholder="username or email" />
          <button className="btn-primary px-4">Search</button>
        </form>
        <div className="mt-3 space-y-3">
          {((directory.data ?? []) as Person[]).map((person) => (
            <article key={person.id} className="card text-sm">
              <p className="font-bold">{person.display_name || "No display name"} {person.is_banned ? <span className="text-rose-300">Banned</span> : null}</p>
              <p className="text-ink/60">{person.username ? `@${person.username}` : "No username"} · {person.email}</p>
              <p className="text-ink/50">{person.onboarded ? "Onboarded" : "Not onboarded"} · KYC {person.kyc_status || "none"} · {person.blue_tick ? "Blue tick" : "No blue tick"} · {person.premium_plan || "No premium"}{person.account_title ? ` · ${person.account_title}` : ""}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {!person.is_banned && (
                  <form action={banUser}><input type="hidden" name="userId" value={person.id} /><button className="btn bg-red-600 py-2 text-sm text-white">Kick / ban</button></form>
                )}
                {person.is_banned && (
                  <form action={unbanUser}><input type="hidden" name="userId" value={person.id} /><button className="btn-ghost py-2 text-sm">Unban</button></form>
                )}
              </div>
              <form action={awardPrivileges} className="mt-3 flex flex-wrap items-center gap-2">
                <input type="hidden" name="userId" value={person.id} />
                <label className="text-xs"><input type="checkbox" name="blueTick" className="mr-1" />Blue tick</label>
                <label className="text-xs"><input type="checkbox" name="removeBlue" className="mr-1" />Remove tick</label>
                <select name="plan" className="input w-auto py-2 text-xs" defaultValue="">
                  <option value="">Premium unchanged</option>
                  <option value="monthly">Monthly premium</option>
                  <option value="fast_track">Fast track</option>
                  <option value="yearly">Yearly</option>
                  <option value="clear">Remove premium</option>
                </select>
                <button className="btn-primary py-2 text-sm">Award</button>
              </form>
              <form action={setAccountTitle} className="mt-2 flex gap-2">
                <input type="hidden" name="userId" value={person.id} />
                <input className="input" name="title" defaultValue={person.account_title || ""} placeholder="Title, not Founder" maxLength={24} />
                <button className="btn-ghost py-2 text-sm">Save title</button>
              </form>
            </article>
          ))}
          {q && (directory.data ?? []).length === 0 && <p className="text-sm text-ink/50">No account matches that search.</p>}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">Reports</h2>
        <div className="mt-3 flex gap-2">
          <Link href="/admin" className={`chip ${tab === "open" ? "chip-on" : ""}`}>Open user reports</Link>
          <Link href="/admin?tab=all" className={`chip ${tab === "all" ? "chip-on" : ""}`}>All user reports</Link>
        </div>
        <div className="mt-3 space-y-3">
          {(reports.data ?? []).length === 0 && <p className="text-sm text-ink/50">No user reports.</p>}
          {(reports.data ?? []).map((report) => (
            <article key={report.id} className="card space-y-2 text-sm">
              <p className="font-bold">{label(report.reported as string)} · {reasonLabel(report.reason as string)}</p>
              <p className="text-ink/55">{report.status} · reported by {label(report.reporter as string)}</p>
              {report.details && <p>{report.details}</p>}
              <div className="flex flex-wrap gap-2">
                <form action={banUser}><input type="hidden" name="userId" value={report.reported as string} /><button className="btn bg-red-600 py-2 text-sm text-white">Kick / ban</button></form>
                {report.status === "open" && (
                  <form action={setReportStatus}><input type="hidden" name="id" value={report.id} /><input type="hidden" name="status" value="dismissed" /><button className="btn-ghost py-2 text-sm">Dismiss</button></form>
                )}
              </div>
            </article>
          ))}
        </div>
        <h3 className="mt-6 font-bold">Post and comment reports</h3>
        <div className="mt-3 space-y-3">
          {(contentReports.data ?? []).length === 0 && <p className="text-sm text-ink/50">No post or comment reports.</p>}
          {(contentReports.data ?? []).map((report) => (
            <article key={report.id as string} className="card text-sm">
              <p className="font-bold">{report.target_type} · {report.reason}</p>
              <p className="text-ink/55">{label(report.reporter as string)} · {report.status}</p>
              {report.details && <p className="mt-1">{report.details as string}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {report.target_type === "post" ? (
                  <form action={removePost}><input type="hidden" name="id" value={report.target_id as string} /><button className="btn bg-red-600 py-2 text-sm text-white">Remove post</button></form>
                ) : (
                  <form action={removeComment}><input type="hidden" name="id" value={report.target_id as string} /><button className="btn bg-red-600 py-2 text-sm text-white">Remove comment</button></form>
                )}
                {report.status === "open" && (
                  <form action={setContentReportStatus}><input type="hidden" name="id" value={report.id as string} /><input type="hidden" name="status" value="dismissed" /><button className="btn-ghost py-2 text-sm">Dismiss</button></form>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">Banned accounts</h2>
        <div className="mt-3 space-y-2">
          {((banned.data ?? []) as Person[]).length === 0 && <p className="text-sm text-ink/50">None.</p>}
          {((banned.data ?? []) as Person[]).map((person) => (
            <div key={person.id} className="card flex items-center justify-between py-3 text-sm">
              <div><p className="font-semibold">{person.username ? `@${person.username}` : person.email}</p><p className="text-xs text-ink/50">{person.email}</p></div>
              <form action={unbanUser}><input type="hidden" name="userId" value={person.id} /><button className="btn-ghost py-2 text-sm">Unban</button></form>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">Complaints</h2>
        <div className="mt-3 space-y-3">
          {(complaints.data ?? []).length === 0 && <p className="text-sm text-ink/50">No complaints.</p>}
          {(complaints.data ?? []).map((item) => (
            <article key={item.id as string} className="card text-sm">
              <p className="font-bold">{label(item.user_id as string)} · {item.status as string}</p>
              <p className="mt-1">{item.body as string}</p>
              {item.status === "open" && (
                <form action={setComplaintStatus} className="mt-2"><input type="hidden" name="id" value={item.id as string} /><input type="hidden" name="status" value="reviewed" /><button className="btn-ghost py-2 text-sm">Mark reviewed</button></form>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">KYC</h2>
        <div className="mt-3 space-y-3">
          {(kyc.data ?? []).length === 0 && <p className="text-sm text-ink/50">No identity submissions.</p>}
          {(kyc.data ?? []).map((item) => (
            <article key={item.id as string} className="card text-sm">
              <p className="font-bold">{label(item.user_id as string)} · {item.audience as string} · {item.status as string}</p>
              {item.status === "pending" && (
                <div className="mt-2 flex gap-2">
                  <form action={reviewKyc}><input type="hidden" name="id" value={item.id as string} /><input type="hidden" name="userId" value={item.user_id as string} /><input type="hidden" name="status" value="approved" /><button className="btn-primary py-2 text-sm">Approve KYC</button></form>
                  <form action={reviewKyc}><input type="hidden" name="id" value={item.id as string} /><input type="hidden" name="userId" value={item.user_id as string} /><input type="hidden" name="status" value="rejected" /><button className="btn-ghost py-2 text-sm">Reject</button></form>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">Bank-transfer receipts</h2>
        <div className="mt-3 space-y-3">
          {(transfers.data ?? []).length === 0 && <p className="text-sm text-ink/50">No premium receipts.</p>}
          {(transfers.data ?? []).map((item) => (
            <article key={item.id as string} className="card text-sm">
              <p className="font-bold">{label(item.user_id as string)} · {item.currency as string} {String(item.amount)} · {item.plan as string}</p>
              <p className="text-ink/55">{item.reference as string} · {item.status as string}</p>
              {item.status === "pending" && (
                <div className="mt-2 flex gap-2">
                  <form action={reviewTransfer}>
                    <input type="hidden" name="id" value={item.id as string} />
                    <input type="hidden" name="userId" value={item.user_id as string} />
                    <input type="hidden" name="plan" value={item.plan as string} />
                    <input type="hidden" name="status" value="approved" />
                    <button className="btn-primary py-2 text-sm">Approve blue tick</button>
                  </form>
                  <form action={reviewTransfer}>
                    <input type="hidden" name="id" value={item.id as string} />
                    <input type="hidden" name="userId" value={item.user_id as string} />
                    <input type="hidden" name="status" value="rejected" />
                    <button className="btn-ghost py-2 text-sm">Reject</button>
                  </form>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">Withdrawals</h2>
        <div className="mt-3 space-y-3">
          {(withdrawals.data ?? []).length === 0 && <p className="text-sm text-ink/50">No withdrawal requests.</p>}
          {(withdrawals.data ?? []).map((item) => (
            <article key={item.id as string} className="card text-sm">
              <p className="font-bold">{label(item.user_id as string)} · {item.currency as string} {String(item.amount)} · {item.status as string}</p>
              {item.status === "pending" && (
                <div className="mt-2 flex gap-2">
                  <form action={reviewWithdrawal}><input type="hidden" name="id" value={item.id as string} /><input type="hidden" name="status" value="approved" /><button className="btn-primary py-2 text-sm">Approve</button></form>
                  <form action={reviewWithdrawal}><input type="hidden" name="id" value={item.id as string} /><input type="hidden" name="status" value="rejected" /><button className="btn-ghost py-2 text-sm">Reject</button></form>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10 space-y-4" id="founder-ad">
        <h2 className="text-lg font-bold">Founder tools</h2>
        <FounderAdForm />
        <FinanceForm bankName={finance.bank_name} accountName={finance.account_name} accountNumber={finance.account_number} instructions={finance.instructions} />
        <FundraiserAdmin pending={pending} contributions={(receipts.data ?? []).map((row) => ({
          id: row.id as string,
          fundraiserId: row.fundraiser_id as string,
          amount: Number(row.amount_ngn),
          message: (row.message as string | null) ?? null,
          status: row.status as string,
        }))} />
        <form action={sendAnnouncement} className="card space-y-2">
          <h2 className="font-bold">Send an alert</h2>
          <input className="input" name="title" placeholder="Alert title" required maxLength={120} />
          <textarea className="input min-h-20" name="body" placeholder="What should every onboarded account see?" maxLength={280} />
          <button className="btn-primary w-full">Send announcement</button>
        </form>
        {phaseError && <p className="text-sm text-amber-200">Run supabase/migrations/20261201120000_dec1_admin_and_rules.sql if a queue is missing. {phaseError}</p>}
      </section>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Admin</h1>
        <Link href="/feed" className="chip">Back to app</Link>
      </div>
      {children}
    </main>
  );
}
