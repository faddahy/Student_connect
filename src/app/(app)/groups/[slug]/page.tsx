import Link from "next/link";
import { notFound } from "next/navigation";
import { GROUPS, POSTS, isBlocked, personByUsername } from "@/lib/demo/data";
import { FounderBadge } from "@/components/social/FounderBadge";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { loadGroup } from "@/lib/social/load";
import { joinGroup } from "@/app/actions/phase";

export const metadata = { title: "Group" };
export const dynamic = "force-dynamic";

export default async function GroupPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await requireUser();
  if (session.supabase && isSupabaseConfigured()) {
    const live = await loadGroup(session.supabase, slug, session.user.id).catch(() => null);
    if (!live) notFound();
    return (
      <main className="px-4">
        <h1 className="text-2xl font-extrabold">{live.group.name}</h1>
        <p className="mt-1 text-sm text-ink/60">{live.group.about}</p>
        <p className="mt-2 text-xs text-ink/40">{live.members.map((member) => `@${member.username}`).join(" · ") || "No members yet"}</p>
        {!live.joined && (
          <form className="mt-3" action={async () => { "use server"; await joinGroup(live.group.id, live.group.slug); }}>
            <button className="btn-primary py-2 text-sm">Join group</button>
          </form>
        )}
        <div className="mt-4 space-y-3">
          {live.posts.length === 0 && <p className="text-sm text-ink/50">No posts in this group yet.</p>}
          {live.posts.map((post) => (
            <article key={post.id} className="card">
              <p className="flex items-center gap-2 text-sm font-bold">@{post.author.username} {post.author.founder && <FounderBadge />}</p>
              <p className="mt-2 text-sm leading-relaxed">{post.body}</p>
            </article>
          ))}
        </div>
        <Link href="/groups" className="btn-ghost mt-4">All groups</Link>
      </main>
    );
  }

  const group = GROUPS.find((item) => item.slug === slug);
  if (!group) notFound();
  const viewer = session.persona?.username ?? "ada";
  const posts = POSTS.filter((post) => post.groupSlug === slug);
  return (
    <main className="px-4">
      <h1 className="text-2xl font-extrabold">{group.name}</h1>
      <p className="mt-1 text-sm text-ink/60">{group.about}</p>
      <p className="mt-2 text-xs text-ink/40">{group.members.map((name) => `@${name}`).join(" · ")}</p>
      <div className="mt-4 space-y-3">
        {posts.map((post) => {
          const author = personByUsername(post.author);
          const blocked = isBlocked(viewer, post.author);
          return (
            <article key={post.id} className="card">
              {blocked && <p className="mb-2 text-xs text-amber-100">Blocked profile. This public group post is still visible, and DMs stay closed.</p>}
              <p className="flex items-center gap-2 text-sm font-bold">@{author?.username} {author?.username === "yagyok" && <FounderBadge />}</p>
              <p className="mt-2 text-sm leading-relaxed">{post.body}</p>
            </article>
          );
        })}
      </div>
      <Link href="/feed" className="btn-ghost mt-4">Back to feed</Link>
    </main>
  );
}
