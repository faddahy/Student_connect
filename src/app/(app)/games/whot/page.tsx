import { WhotBoard } from "@/components/games/WhotBoard";

export const metadata = { title: "Whot" };

export default function WhotPage() {
  return (
    <main className="flex h-[calc(100dvh-10.5rem)] flex-col overflow-hidden px-3">
      <h1 className="text-xl font-extrabold">Whot</h1>
      <div className="min-h-0 flex-1">
        <WhotBoard />
      </div>
    </main>
  );
}
