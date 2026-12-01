"use client";

import { useState } from "react";
import Link from "next/link";

const LINKS = [
  { href: "/about", label: "About Luckey" },
  { href: "/care", label: "Customer Care" },
  { href: "/partnership", label: "Partnership" },
  { href: "/discover", label: "Dating" },
  { href: "/games", label: "Games" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/wallet", label: "Wallet" },
  { href: "/fundraiser", label: "Fundraiser Zone" },
  { href: "/notifications", label: "Notifications" },
  { href: "/saved", label: "Saved posts" },
  { href: "/guidelines", label: "Community Guidelines" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/profile#complaint", label: "Report a Complaint" },
];

export function AppMenu({ admin, founder }: { admin: boolean; founder: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="grid h-9 w-9 place-items-center rounded-full bg-white/5 ring-1 ring-white/10" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M5 7h14M5 12h14M5 17h14" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => setOpen(false)}>
          <nav className="h-full w-[min(100%,20rem)] overflow-y-auto bg-navy p-5 shadow-2xl ring-1 ring-white/10" onClick={(event) => event.stopPropagation()} aria-label="App menu">
            <div className="flex items-center justify-between">
              <p className="text-lg font-black">Menu</p>
              <button type="button" className="text-sm font-semibold text-ink/60" onClick={() => setOpen(false)}>Close</button>
            </div>
            <ul className="mt-5 space-y-1">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="block rounded-2xl px-3 py-3 font-semibold hover:bg-white/5" onClick={() => setOpen(false)}>
                    {link.label}
                  </Link>
                </li>
              ))}
              {(admin || founder) && (
                <li>
                  <Link href="/admin" className="block rounded-2xl px-3 py-3 font-semibold text-amber-200 hover:bg-white/5" onClick={() => setOpen(false)}>Admin</Link>
                </li>
              )}
              {founder && (
                <li>
                  <Link href="/admin#founder-ad" className="block rounded-2xl px-3 py-3 font-semibold hover:bg-white/5" onClick={() => setOpen(false)}>Create an ad</Link>
                </li>
              )}
            </ul>
          </nav>
        </div>
      )}
    </>
  );
}
