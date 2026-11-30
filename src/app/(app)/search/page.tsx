import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { POSTS, PEOPLE, GROUPS } from "@/lib/demo/data";
import { searchDirectory } from "@/lib/social/load";
import { FounderBadge } from "@/components/social/FounderBadge";

export const metadata = { title: "Search" };
export const dynamic = "force-dynamic";

const FILTERS = ["posts", "comments", "people", "groups"] as const;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  const params = await searchParams;
  const q = (params.q || "").trim();
  const filter = FILTERS.includes(params.filter as (typeof FILTERS)[number]) ? (params.filter as (typeof FILTERS)[number]) : "posts";
  const session = await requireUser();
  const live = session.supabase && isSupabaseConfigured() && q
    ? await searchDirectory(session.supabase, q, session.user.id).catch(() => null)
    : null;
  const demoPosts = !live && q ? POSTS.filter((post) => post.body.toLowerCase().includes(q.toLowerCase())) : [];
  const demoPeople = !live && q ? PEOPLE.filter((person) => person.username.includes(q.toLowerCase()) || person.displayName.toLowerCase().includes(q.toLowerCase())) : [];
  const demoGroups = !live && q ? GROUPS.filter((group) => group.name.toLowerCase().includes(q.toLowerCase())) : [];

  return (
    <main className="px-4">
      <h1 className="text-2xl font-extrabold">Search</h1>
      <form className="mt-3 flex gap-2" action="/search">
        <input className="input" name="q" defaultValue={q} placeholder="Search Luckey" aria-label="Search" />
        <input type="hidden" name="filter" value={filter} />
        <button className="btn-primary px-4">Go</button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <Link key={item} href={`/search?q=${encodeURIComponent(q)}&filter=${item}`} className={`chip capitalize ${filter === item ? "chip-on" : ""}`}>{item}</Link>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {!q && <p className="text-sm text-ink/50">Search posts, comments, people, and groups.</p>}
        {filter === "posts" && (live?.posts ?? []).map((post) => (
          <Link key={post.id} href={`/post/${post.id}`} className="card block text-sm">
            <span className="font-semibold">@{post.author.username}</span> {post.author.founder && <FounderBadge />}
            <p className="mt-1">{post.body}</p>
          </Link>
        ))}
        {filter === "posts" && demoPosts.map((post) => (
          <Link key={post.id} href={`/post/${post.id}`} className="card block text-sm">@{post.author}: {post.body || "Repost"}</Link>
        ))}
        {filter === "comments" && (live?.comments ?? []).map((comment) => (
          <Link key={comment.id} href={`/post/${comment.postId}`} className="card block text-sm">
            @{comment.author.username} {comment.author.founder && <FounderBadge />}: {comment.body}
          </Link>
        ))}
        {filter === "people" && (live?.people ?? []).map((person) => (
          <Link key={person.id} href={`/u/${person.username}`} className="card flex items-center justify-between text-sm">
            <span><b>{person.displayName}</b> @{person.username}</span>
            {person.founder && <FounderBadge />}
          </Link>
        ))}
        {filter === "people" && demoPeople.map((person) => (
          <Link key={person.id} href={`/u/${person.username}`} className="card block text-sm"><b>{person.displayName}</b> @{person.username}</Link>
        ))}
        {filter === "groups" && (live?.groups ?? demoGroups).map((group) => (
          <Link key={group.slug} href={`/groups/${group.slug}`} className="card block text-sm"><b>{group.name}</b><p className="text-ink/60">{group.about}</p></Link>
        ))}
        {q && filter === "posts" && (live ? live.posts.length === 0 : demoPosts.length === 0) && <p className="text-sm text-ink/50">No posts match.</p>}
        {q && filter === "comments" && (live ? live.comments.length === 0 : true) && !live && <p className="text-sm text-ink/50">Comment search uses the live database.</p>}
        {q && filter === "people" && (live ? live.people.length === 0 : demoPeople.length === 0) && <p className="text-sm text-ink/50">No people match.</p>}
        {q && filter === "groups" && ((live?.groups.length ?? demoGroups.length) === 0) && <p className="text-sm text-ink/50">No groups match.</p>}
      </div>
    </main>
  );
}
