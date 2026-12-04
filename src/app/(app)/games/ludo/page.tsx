import { LudoBoard } from "@/components/games/LudoBoard";

export const metadata = { title: "Ludo" };

export default function LudoPage() {
  return (
    <main className="flex h-[calc(100dvh-10.5rem)] flex-col overflow-hidden px-3">
      <h1 className="text-xl font-extrabold">Ludo</h1>
      <div className="min-h-0 flex-1 overflow-hidden">
        <LudoBoard />
      </div>
    </main>
  );
}
