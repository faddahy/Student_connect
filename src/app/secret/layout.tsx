import Link from "next/link";
import { Logo } from "@/components/Logo";
import { BottomNav } from "@/components/BottomNav";
import { AgeBlocked } from "@/components/AgeBlocked";
import { isAdult } from "@/lib/age";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Secret Zone layout. This tree is ad-free: no third-party ad scripts are mounted here.
 * Members under 18 never receive the room.
 */
export default async function SecretLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const adult = session.demo ? (session.persona?.age ?? 0) >= 18 : isAdult(session.profile?.dob);
  return (
    <div className="mx-auto min-h-dvh max-w-lg pb-24" data-secret-zone="ad-free">
      <header className="flex items-center justify-between px-4 py-3">
        <Link href="/feed"><Logo small /></Link>
        <Link href="/discover" className="text-sm font-semibold text-ink/60">Dating</Link>
      </header>
      {adult ? children : <AgeBlocked room="Transactional Dating and every other 18+ room" />}
      <BottomNav />
    </div>
  );
}
