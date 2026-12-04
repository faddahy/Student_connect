import { WhotBoard } from "@/components/games/WhotBoard";

export const metadata = { title: "Highest number out" };

export default function HighestPage() {
  return (
    <main className="flex h-[calc(100dvh-10.5rem)] flex-col overflow-hidden px-3">
      <h1 className="text-xl font-extrabold">Highest number out</h1>
      <div className="min-h-0 flex-1">
        <WhotBoard initialStyle="highest-out" />
      </div>
    </main>
  );
}
