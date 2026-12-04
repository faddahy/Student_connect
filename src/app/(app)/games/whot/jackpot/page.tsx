import { JackpotBoard } from "@/components/games/JackpotBoard";

export const metadata = { title: "Jackpot" };

export default function JackpotPage() {
  return (
    <main className="flex h-[calc(100dvh-10.5rem)] flex-col overflow-hidden px-3">
      <h1 className="text-xl font-extrabold">Jackpot</h1>
      <div className="min-h-0 flex-1">
        <JackpotBoard />
      </div>
    </main>
  );
}
