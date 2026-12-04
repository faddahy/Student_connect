import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { MessageStarter } from "./MessageStarter";

export const metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ with?: string }> }) {
  const session = await requireUser();
  const withName = (await searchParams).with || "";
  const blueTick = Boolean(session.profile?.blue_tick);
  if (!session.supabase || !isSupabaseConfigured()) {
    return (
      <main className="px-4">
        <h1 className="text-2xl font-extrabold">Messages</h1>
        <p className="mt-2 text-sm text-ink/70">Only blue tick members can start or send a direct message. Nothing is stored until Supabase is connected.</p>
        {!blueTick && <p className="mt-3 rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-black">Your account does not have a blue tick, so sending stays closed.</p>}
        {blueTick && <MessageStarter initialUsername={withName} />}
      </main>
    );
  }
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("conversations")
    .select("id, user_low, user_high, created_at")
    .or(`user_low.eq.${session.user.id},user_high.eq.${session.user.id}`)
    .order("created_at", { ascending: false });
  const ids = [...new Set((rows ?? []).flatMap((row) => [String(row.user_low), String(row.user_high)]).filter((id) => id !== session.user.id))];
  const peopleResult = ids.length ? await supabase.rpc("profiles_for", { ids }) : { data: [] };
  const people = (peopleResult.data ?? []) as Array<{ id: string; username: string | null }>;
  const names = new Map(people.map((person) => [person.id, person.username || "account"]));

  return (
    <main className="px-4">
      <h1 className="text-2xl font-extrabold">Messages</h1>
      <p className="mt-1 text-sm text-ink/70">Direct messages work like any social app. Only a blue tick can start or send one.</p>
      {!blueTick && <p className="mt-3 rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-black">Get a blue tick before you can message someone.</p>}
      {blueTick && <MessageStarter initialUsername={withName} />}
      <ul className="mt-4 space-y-2">
        {(rows ?? []).length === 0 && <li className="text-sm text-ink/50">No conversations yet.</li>}
        {(rows ?? []).map((row) => {
          const other = row.user_low === session.user.id ? row.user_high : row.user_low;
          const username = names.get(String(other)) || "account";
          return (
            <li key={row.id as string}>
              <Link href={`/messages/${row.id}`} className="card block font-bold text-white">@{username}</Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
