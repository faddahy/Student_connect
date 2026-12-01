"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/config";
import { naira } from "@/lib/format";
import { SPONSORSHIP_TERMS } from "@/lib/fundraiser-copy";
import type { LiveFundraiser } from "@/lib/social/types";
import { createFundraiser, submitContribution } from "@/app/actions/phase";

export function SponsorshipNotice() {
  return (
    <aside className="rounded-2xl bg-amber-300/10 px-3 py-3 text-sm leading-relaxed text-amber-50 ring-1 ring-amber-200/20">
      {SPONSORSHIP_TERMS}
    </aside>
  );
}

export function FundraiserList({
  campaigns,
  mine,
}: {
  campaigns: LiveFundraiser[];
  mine: LiveFundraiser[];
}) {
  const visible = campaigns.filter((item) => item.status === "approved" || item.status === "completed");
  return (
    <main className="px-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Fundraiser Zone</h1>
          <p className="text-sm text-ink/55">Approved ideas Luckey can sponsor.</p>
        </div>
        <Link href="/fundraiser/new" className="btn-primary px-3 py-2 text-sm">Submit an idea</Link>
      </div>
      <div className="mt-3"><SponsorshipNotice /></div>
      <div className="mt-4 space-y-3">
        {visible.length === 0 && <p className="card text-sm text-ink/50">No approved fundraisers yet. Submissions stay private until an admin approves them.</p>}
        {visible.map((item) => <FundraiserCard key={item.id} item={item} />)}
      </div>
      {mine.length > 0 && (
        <section className="mt-6">
          <h2 className="font-bold">Your requests</h2>
          <ul className="mt-2 space-y-2">
            {mine.map((item) => (
              <li key={item.id} className="card text-sm">
                <p className="font-semibold">{item.title}</p>
                <p className="text-ink/50">Status: {item.status}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function FundraiserCard({ item }: { item: LiveFundraiser }) {
  const progress = Math.min(100, Math.round((item.fundedNgn / Math.max(item.targetNgn, 1)) * 100));
  return (
    <article className="card">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink/40">@{item.owner.username}</p>
      <h2 className="mt-1 text-lg font-bold">{item.title}</h2>
      {item.images && item.images.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {item.images.slice(0, 4).map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" loading="lazy" decoding="async" className="aspect-video w-full rounded-2xl object-cover" />
          ))}
        </div>
      )}
      <p className="mt-2 line-clamp-3 text-sm text-ink/70">{item.plan}</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-amber-300" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-2 text-sm">{naira(item.fundedNgn)} of {naira(item.targetNgn)}</p>
      <Link href={`/fundraiser/${item.id}`} className="mt-3 inline-block text-sm font-semibold text-brand-200">View and contribute</Link>
    </article>
  );
}

export function FundraiserForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [plan, setPlan] = useState("");
  const [target, setTarget] = useState("");
  const [needs, setNeeds] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [error, setError] = useState<string>();

  async function onImages(files: FileList | null) {
    if (!files?.length) return;
    const room = 4 - images.length;
    const added: string[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      if (!file.type.startsWith("image/")) continue;
      const compressed = await imageCompression(file, { maxSizeMB: 0.4, maxWidthOrHeight: 1280, useWebWorker: true, fileType: "image/webp" });
      if (!isSupabaseConfigured()) {
        added.push(URL.createObjectURL(compressed));
        continue;
      }
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        setError("Sign in again before uploading.");
        return;
      }
      const path = `${userData.user.id}/${crypto.randomUUID()}.webp`;
      const { error: uploadError } = await supabase.storage.from("fundraiser-images").upload(path, compressed, { contentType: "image/webp", cacheControl: "31536000" });
      if (uploadError) {
        setError(uploadError.message);
        return;
      }
      added.push(path);
    }
    setImages((current) => [...current, ...added].slice(0, 4));
  }

  return (
    <main className="px-4">
      <h1 className="text-2xl font-extrabold">Submit a fundraiser</h1>
      <p className="mt-1 text-sm text-ink/55">Requests start as pending and stay hidden until an admin approves them.</p>
      <div className="mt-3"><SponsorshipNotice /></div>
      <form
        className="mt-4 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (images.length < 1 || images.length > 4) {
            setError("Add 1 to 4 images.");
            return;
          }
          void createFundraiser({ title, plan, target, needs, images }).then((result) => {
            if ("error" in result && result.error) setError(result.error);
            else router.push("/fundraiser");
          });
        }}
      >
        <label className="label" htmlFor="title">Title</label>
        <input id="title" className="input" value={title} onChange={(event) => setTitle(event.target.value)} required />
        <label className="label" htmlFor="plan">Business plan</label>
        <textarea id="plan" className="input min-h-32" value={plan} onChange={(event) => setPlan(event.target.value)} required />
        <label className="label" htmlFor="target">Funding target (NGN)</label>
        <input id="target" className="input" inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} required />
        <label className="label" htmlFor="images">Images ({images.length}/4)</label>
        <input id="images" className="input" type="file" accept="image/*" multiple onChange={(event) => void onImages(event.target.files)} />
        <p className="text-xs text-ink/45">1 to 4 pictures. They are compressed before upload.</p>
        <label className="label" htmlFor="needs">Tools, equipment, shop, and other needs</label>
        <textarea id="needs" className="input min-h-28" value={needs} onChange={(event) => setNeeds(event.target.value)} placeholder={"One item per line\nSewing machine\nShop rent for 3 months"} required />
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <button className="btn-primary w-full">Submit for review</button>
      </form>
    </main>
  );
}

export function ContributionPanel({
  fundraiserId,
  userId,
  reference,
  bankName,
  accountName,
  accountNumber,
  instructions,
}: {
  fundraiserId: string;
  userId: string;
  reference: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  instructions: string;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [receiptPath, setReceiptPath] = useState("");
  const [error, setError] = useState<string>();

  async function onFile(file: File | undefined) {
    if (!file) return;
    const supabase = createClient();
    const path = `${userId}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.]+/g, "")}`;
    const { error: uploadError } = await supabase.storage.from("receipts").upload(path, file);
    if (uploadError) setError(uploadError.message);
    else setReceiptPath(path);
  }

  return (
    <section className="card mt-4">
      <h2 className="font-bold">Contribute</h2>
      <p className="mt-2 text-sm text-ink/70">Transfer to the founder account and put this exact description on the payment:</p>
      <p className="mt-2 rounded-2xl bg-navy px-3 py-2 font-mono text-sm">{reference}</p>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-ink/50">Bank</dt><dd>{bankName}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-ink/50">Account name</dt><dd>{accountName}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-ink/50">Account number</dt><dd>{accountNumber}</dd></div>
      </dl>
      <p className="mt-2 text-xs text-ink/45">{instructions}</p>
      <form
        className="mt-4 space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          void submitContribution({ fundraiserId, amount, message, receiptPath }).then((result) => {
            if ("error" in result && result.error) setError(result.error);
            else {
              setAmount("");
              setMessage("");
              setError(undefined);
              router.refresh();
            }
          });
        }}
      >
        <h3 className="font-semibold">Submit receipt / message finance</h3>
        <p className="text-xs text-ink/50">Use this if the description was missing or you want finance to confirm the transfer.</p>
        <input className="input" inputMode="decimal" placeholder="Amount sent" value={amount} onChange={(event) => setAmount(event.target.value)} required />
        <textarea className="input min-h-20" placeholder="Message the finance team" value={message} onChange={(event) => setMessage(event.target.value)} />
        <input className="input" type="file" accept="image/*,application/pdf" onChange={(event) => void onFile(event.target.files?.[0])} />
        {receiptPath && <p className="text-xs text-emerald-300">Receipt attached.</p>}
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <button className="btn-primary w-full">Send to finance</button>
      </form>
    </section>
  );
}
