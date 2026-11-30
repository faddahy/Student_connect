"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createFounderAd, reviewFundraiser, updateFinance, verifyContribution } from "@/app/actions/phase";
import type { LiveFundraiser } from "@/lib/social/types";

export function FounderAdForm() {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [cta, setCta] = useState("Learn more");
  const [ctaUrl, setCtaUrl] = useState("");
  const [note, setNote] = useState<string>();
  return (
    <form
      id="founder-ad"
      className="card space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void createFounderAd({ body, cta, ctaUrl }).then((result) => {
          if ("error" in result && result.error) setNote(result.error);
          else {
            setBody("");
            setNote("Ad published into the feed slots.");
            router.refresh();
          }
        });
      }}
    >
      <h2 className="font-bold">Manual founder ad</h2>
      <textarea className="input min-h-24" value={body} onChange={(event) => setBody(event.target.value)} placeholder="Ad copy" maxLength={280} required />
      <input className="input" value={cta} onChange={(event) => setCta(event.target.value)} placeholder="Button label" />
      <input className="input" value={ctaUrl} onChange={(event) => setCtaUrl(event.target.value)} placeholder="Optional link" />
      <button className="btn-primary w-full">Publish ad</button>
      {note && <p className="text-sm text-ink/70">{note}</p>}
    </form>
  );
}

export function FundraiserAdmin({
  pending,
  contributions,
}: {
  pending: LiveFundraiser[];
  contributions: { id: string; fundraiserId: string; amount: number; message: string | null; status: string }[];
}) {
  const router = useRouter();
  return (
    <section className="mt-6 space-y-3">
      <h2 className="text-lg font-bold">Fundraiser review</h2>
      {pending.length === 0 && <p className="text-sm text-ink/50">No pending requests.</p>}
      {pending.map((item) => (
        <article key={item.id} className="card text-sm">
          <p className="font-bold">{item.title}</p>
          <p className="mt-1 text-ink/70">{item.plan}</p>
          <ul className="mt-2 list-disc pl-5">{item.needs.map((need) => <li key={need.id}>{need.label}</li>)}</ul>
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn-primary py-2 text-sm" onClick={() => void reviewFundraiser(item.id, "approved").then(() => router.refresh())}>Approve</button>
            <button type="button" className="btn-ghost py-2 text-sm" onClick={() => void reviewFundraiser(item.id, "rejected").then(() => router.refresh())}>Reject</button>
          </div>
        </article>
      ))}
      <h3 className="font-bold">Contribution receipts</h3>
      {contributions.length === 0 && <p className="text-sm text-ink/50">No receipts waiting.</p>}
      {contributions.map((item) => (
        <article key={item.id} className="card text-sm">
          <p>₦{item.amount} · {item.status}</p>
          {item.message && <p className="text-ink/70">{item.message}</p>}
          {item.status === "pending" && (
            <div className="mt-2 flex gap-2">
              <button type="button" className="btn-primary py-2 text-sm" onClick={() => void verifyContribution(item.id, item.fundraiserId, item.amount, true).then(() => router.refresh())}>Verify and credit</button>
              <button type="button" className="btn-ghost py-2 text-sm" onClick={() => void verifyContribution(item.id, item.fundraiserId, item.amount, false).then(() => router.refresh())}>Reject</button>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

export function FinanceForm({
  bankName,
  accountName,
  accountNumber,
  instructions,
}: {
  bankName: string;
  accountName: string;
  accountNumber: string;
  instructions: string;
}) {
  const [bank, setBank] = useState(bankName);
  const [name, setName] = useState(accountName);
  const [number, setNumber] = useState(accountNumber);
  const [note, setNote] = useState(instructions);
  const [message, setMessage] = useState<string>();
  return (
    <form
      className="card mt-4 space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        void updateFinance({ bankName: bank, accountName: name, accountNumber: number, instructions: note }).then((result) => {
          setMessage("error" in result && result.error ? result.error : "Payment details saved.");
        });
      }}
    >
      <h2 className="font-bold">Founder payment details</h2>
      <input className="input" value={bank} onChange={(event) => setBank(event.target.value)} placeholder="Bank" />
      <input className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="Account name" />
      <input className="input" value={number} onChange={(event) => setNumber(event.target.value)} placeholder="Account number" />
      <textarea className="input min-h-20" value={note} onChange={(event) => setNote(event.target.value)} />
      <button className="btn-primary w-full">Save</button>
      {message && <p className="text-sm">{message}</p>}
    </form>
  );
}
