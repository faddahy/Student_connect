import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { BottomNav } from "@/components/BottomNav";
import { Logo } from "@/components/Logo";
import { AppMenu } from "@/components/AppMenu";
import { isAdminEmail } from "@/lib/supabase/admin";
import { isFounderAccount } from "@/lib/founder";
import { isChosenUsername } from "@/lib/username";
import { unreadCount } from "@/lib/social/load";
import { IdleReturn } from "@/components/IdleReturn";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const { profile, user } = session;
  if (profile?.is_banned) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold">Account suspended</h1>
        <p className="mt-2 text-ink/60">This account was suspended for breaking the Community Guidelines.</p>
        <form action="/auth/signout" method="post" className="mt-6"><button className="btn-ghost">Sign out</button></form>
      </main>
    );
  }
  if (!profile?.onboarded || !isChosenUsername(profile.username)) redirect("/onboarding");
  if (!session.demo && session.supabase) {
    const last = profile.last_active ? new Date(profile.last_active).getTime() : 0;
    if (!last || Date.now() - last > 15 * 60 * 1000) {
      await session.supabase.from("profiles").update({ last_active: new Date().toISOString() }).eq("id", user.id);
    }
  }
  const admin = session.demo ? Boolean(session.persona?.admin) : isAdminEmail(user.email);
  const founder = session.demo ? session.persona?.username === "yagyok" : isFounderAccount({ ...profile, email: user.email });
  const persona = session.persona?.username;
  const unread = session.supabase ? await unreadCount(session.supabase, user.id).catch(() => 0) : 0;

  return (
    <div className="mx-auto min-h-dvh max-w-lg pb-24">
      <IdleReturn />
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-white/5 bg-navy/90 px-4 py-3 backdrop-blur">
        <Link href="/feed" aria-label="Luckey home"><Logo small /></Link>
        <div className="flex items-center gap-1.5">
          {session.demo && (
            <span className="mr-1 hidden gap-1 sm:flex">
              {(["ada", "tunde", "yagyok"] as const).map((id) => (
                <a key={id} href={`/api/demo/persona?as=${id}&next=/feed`} className={`chip px-2 py-1 text-[11px] ${persona === id ? "chip-on" : ""}`}>
                  {id === "yagyok" ? "@yagyok" : id}
                </a>
              ))}
            </span>
          )}
          {(admin || founder) && (
            <Link href="/admin" className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-navy">Admin</Link>
          )}
          <Link href="/search" aria-label="Search" className="grid h-9 w-9 place-items-center rounded-full bg-white/5 ring-1 ring-white/10">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" strokeLinecap="round" /></svg>
          </Link>
          <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative grid h-9 w-9 place-items-center rounded-full bg-white/5 ring-1 ring-white/10">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 9a6 6 0 1 1 12 0c0 7 2 7 2 7H4s2 0 2-7" strokeLinejoin="round" /><path d="M10 18a2 2 0 0 0 4 0" strokeLinecap="round" /></svg>
            {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-300" />}
          </Link>
          <AppMenu admin={admin} founder={founder} />
        </div>
      </header>
      {children}
      <BottomNav />
    </div>
  );
}
