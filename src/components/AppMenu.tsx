"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const LINKS = [
  { href: "/feed", label: "Feed" },
  { href: "/search", label: "Search" },
  { href: "/messages", label: "Messages" },
  { href: "/discover", label: "Dating" },
  { href: "/anonymous", label: "Anonymous" },
  { href: "/games", label: "Games" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/wallet", label: "Wallet" },
  { href: "/fundraiser", label: "Fundraiser Zone" },
  { href: "/notifications", label: "Notifications" },
  { href: "/saved", label: "Saved posts" },
  { href: "/verify", label: "Blue tick" },
  { href: "/kyc", label: "Identity camera" },
  { href: "/about", label: "About Luckey" },
  { href: "/care", label: "Customer Care" },
  { href: "/partnership", label: "Partnership" },
  { href: "/guidelines", label: "Community Guidelines" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/profile#complaint", label: "Report a Complaint" },
];

export function AppMenu({ admin, founder }: { admin: boolean; founder: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      if (window.history.state?.luckeyMenu) window.history.back();
    };
    window.addEventListener("keydown", onKey);
    window.history.pushState({ luckeyMenu: true }, "");
    const onPop = () => setOpen(false);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
    };
  }, [open]);

  function close() {
    setOpen(false);
    if (window.history.state?.luckeyMenu) window.history.back();
  }

  return (
    <>
      <button type="button" className="grid h-9 w-9 place-items-center rounded-full bg-white text-navy" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 7h14M5 12h14M5 17h14" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70" onClick={close}>
          <nav
            className="flex h-full w-[min(100%,22rem)] flex-col overflow-y-auto bg-black p-5 text-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            aria-label="App menu"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xl font-black text-white">Menu</p>
              <button type="button" className="rounded-full bg-white px-4 py-2 text-sm font-black text-black" onClick={close}>Close</button>
            </div>
            <ul className="mt-5 space-y-2">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="block rounded-2xl bg-white px-4 py-3 text-base font-bold text-black" onClick={() => setOpen(false)}>
                    {link.label}
                  </Link>
                </li>
              ))}
              {(admin || founder) && (
                <li>
                  <Link href="/admin" className="block rounded-2xl bg-[#3DDC97] px-4 py-3 text-base font-black text-black" onClick={() => setOpen(false)}>Admin</Link>
                </li>
              )}
              {founder && (
                <li>
                  <Link href="/admin#founder-ad" className="block rounded-2xl bg-white px-4 py-3 text-base font-bold text-black" onClick={() => setOpen(false)}>Create an ad</Link>
                </li>
              )}
            </ul>
          </nav>
        </div>
      )}
    </>
  );
}
