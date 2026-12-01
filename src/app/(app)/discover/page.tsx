import nextDynamic from "next/dynamic";
import { DatingSection } from "@/components/social/DatingSection";
import { DiscoverDeck } from "./DiscoverDeck";

const DatingDeck = nextDynamic(() => import("@/components/social/DatingDeck").then((mod) => mod.DatingDeck));
const SecretRoom = nextDynamic(() => import("@/components/secret/SecretRoom").then((mod) => mod.SecretRoom));
import { AgeBlocked } from "@/components/AgeBlocked";
import { PEOPLE, isBlocked } from "@/lib/demo/data";
import { isAdult } from "@/lib/age";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Dating" };
export const dynamic = "force-dynamic";

export default async function DiscoverPage() {
  const session = await requireUser();
  const adult = session.demo ? (session.persona?.age ?? 0) >= 18 : isAdult(session.profile?.dob);
  const regular = !adult ? (
    <main className="px-4 pt-4">
      <h1 className="text-2xl font-extrabold">Regular Dating</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink/70">Dating matches open at 18. You can keep using the rest of Luckey.</p>
    </main>
  ) : session.demo && session.persona ? (
    <DatingDeck
      viewer={session.persona}
      candidates={PEOPLE.filter(
        (person) =>
          person.username !== session.persona?.username &&
          person.username !== "yagyok" &&
          person.username !== "zara" &&
          !isBlocked(session.persona?.username || "", person.username),
      )}
    />
  ) : (
    <DiscoverDeck myId={session.user.id} />
  );
  const transactional = adult ? (
    <SecretRoom blueTick={session.demo ? Boolean(session.persona?.blueTick) : Boolean(session.profile?.blue_tick)} username={session.persona?.username ?? session.profile?.username ?? "you"} />
  ) : (
    <AgeBlocked room="Transactional Dating, including paid companionship and 18+ requests," />
  );
  return <DatingSection adult={adult} regular={regular} transactional={transactional} />;
}
