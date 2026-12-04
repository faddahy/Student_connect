import { MemoryBoard } from "@/components/games/MemoryBoard";

export const metadata = { title: "Hide and seek" };

export default function MemoryPage() {
  return (
    <main className="flex h-[calc(100dvh-10.5rem)] flex-col overflow-hidden px-3">
      <h1 className="text-xl font-extrabold">Hide and seek</h1>
      <div className="min-h-0 flex-1">
        <MemoryBoard />
      </div>
    </main>
  );
}
