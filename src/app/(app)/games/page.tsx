import Link from "next/link";

export const metadata = { title: "Games" };

const GAMES = [
  { href: "/games/whot", label: "Whot" },
  { href: "/games/whot/highest", label: "Highest number out" },
  { href: "/games/whot/jackpot", label: "Jackpot" },
  { href: "/games/whot/memory", label: "Hide and seek" },
  { href: "/games/ludo", label: "Ludo" },
];

export default function GamesPage() {
  return (
    <main className="grid h-[calc(100dvh-10.5rem)] grid-rows-[auto_1fr] overflow-hidden px-4">
      <h1 className="text-2xl font-extrabold">Games</h1>
      <div className="grid grid-cols-2 content-start gap-2 pt-3">
        {GAMES.map((game) => (
          <Link key={game.href} href={game.href} className="grid h-20 place-items-center rounded-2xl bg-white text-center text-sm font-black text-black">
            {game.label}
          </Link>
        ))}
      </div>
    </main>
  );
}
