import Link from "next/link";
import { GROUPS } from "@/lib/demo/data";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { loadGroups } from "@/lib/social/load";

export const metadata = { title: "Groups" };
export const dynamic = "force-dynamic";

export default async function GroupsPage() {
  const session = await requireUser();
  const live = session.supabase && isSupabaseConfigured() ? await loadGroups(session.supabase).catch(() => []) : null;
  const groups = live ?? GROUPS.map((group) => ({ slug: group.slug, name: group.name, about: group.about, memberCount: group.members.length }));
  return (
    <main className="px-4">
      <h1 className="text-2xl font-extrabold">Groups</h1>
      <div className="mt-4 space-y-3">
        {groups.length === 0 && <p className="card text-sm text-ink/50">No groups yet.</p>}
        {groups.map((group) => (
          <Link key={group.slug} href={`/groups/${group.slug}`} className="card block">
            <p className="font-bold">{group.name}</p>
            <p className="mt-1 text-sm text-ink/60">{group.about}</p>
            <p className="mt-2 text-xs text-ink/40">{group.memberCount} members</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
