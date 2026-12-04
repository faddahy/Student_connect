"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AccountTitle, FounderBadge } from "@/components/social/FounderBadge";
import { setFollow } from "@/app/actions/phase";
import type { LiveAuthor, LivePost } from "@/lib/social/types";
import { submitComplaint } from "@/app/actions/social";

export function LiveProfile({
  person,
  self,
  followers,
  following,
  posts,
  replies,
  liked,
  viewerFollows,
}: {
  person: LiveAuthor;
  self: boolean;
  followers: LiveAuthor[];
  following: LiveAuthor[];
  posts: LivePost[];
  replies: { id: string; postId: string; body: string }[];
  liked: LivePost[];
  viewerFollows: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"posts" | "replies" | "likes">("posts");
  const [list, setList] = useState<"followers" | "following" | null>(null);
  const [complaint, setComplaint] = useState("");
  const [note, setNote] = useState<string>();
  const people = list === "followers" ? followers : following;

  return (
    <main className="px-4" data-testid="profile">
      <div className="flex items-start gap-3">
        {person.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={person.photo} alt="" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-500 text-xl font-black">{person.displayName.slice(0, 1)}</span>
        )}
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-black">
            {person.displayName}
            {person.founder && <FounderBadge />}
            <AccountTitle title={person.title} />
          </h1>
          <p className="text-sm text-ink/70">{person.username ? `@${person.username}` : "No username"} {person.blueTick && <span className="text-sky-400">●</span>}</p>
          <p className="mt-1 text-sm text-ink/75">{person.bio}</p>
        </div>
      </div>
      {!self && (
        <button
          type="button"
          className="btn-primary mt-4 w-full py-2 text-sm"
          onClick={() => void setFollow(person.id, !viewerFollows).then(() => router.refresh())}
        >
          {viewerFollows ? "Following" : "Follow"}
        </button>
      )}
      {!self && person.username && (
        <Link href={`/messages?with=${person.username}`} className="btn-ghost mt-2 w-full py-2 text-sm">Message</Link>
      )}
      {self && <Link href="/saved" className="btn-ghost mt-4 w-full">Saved posts</Link>}
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Stat label="Posts" value={posts.length} />
        <Stat label="Followers" value={followers.length} onClick={() => setList("followers")} />
        <Stat label="Following" value={following.length} onClick={() => setList("following")} />
      </div>
      {list && (
        <section className="card mt-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold capitalize">{list}</h2>
            <button type="button" className="text-sm text-ink/50" onClick={() => setList(null)}>Close</button>
          </div>
          <ul className="mt-3 space-y-2">
            {people.length === 0 && <li className="text-sm text-ink/50">No one here yet.</li>}
            {people.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                <Link href={`/u/${item.username}`} className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 font-semibold">{item.displayName} {item.founder && <FounderBadge />} <AccountTitle title={item.title} /></p>
                  <p className="text-xs text-ink/50">{item.username ? `@${item.username}` : "No username"}</p>
                </Link>
                {item.id !== person.id && (
                  <button type="button" className="chip px-2 py-1 text-xs" onClick={() => void setFollow(item.id, true).then(() => router.refresh())}>Follow</button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-4 grid grid-cols-3 gap-2">
        {(["posts", "replies", "likes"] as const).map((item) => (
          <button key={item} type="button" className={`chip ${tab === item ? "chip-on" : ""}`} onClick={() => setTab(item)}>
            {item[0].toUpperCase() + item.slice(1)}
          </button>
        ))}
      </div>
      <div className="mt-3 space-y-2">
        {tab === "posts" && posts.map((post) => (
          <Link key={post.id} href={`/post/${post.id}`} className="card block text-sm">{post.body || "Repost"}</Link>
        ))}
        {tab === "replies" && replies.map((reply) => (
          <Link key={reply.id} href={`/post/${reply.postId}`} className="card block text-sm">{reply.body}</Link>
        ))}
        {tab === "likes" && liked.map((post) => (
          <Link key={post.id} href={`/post/${post.id}`} className="card block text-sm">{post.body || `@${post.author.username}`}</Link>
        ))}
        {tab === "posts" && posts.length === 0 && <p className="text-sm text-ink/50">No posts yet.</p>}
      </div>
      {self && (
        <section id="complaint" className="card mt-4">
          <h2 className="font-bold">Report a complaint</h2>
          <form
            className="mt-3 space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              void submitComplaint(complaint).then((result) => {
                if ("error" in result && result.error) setNote(result.error);
                else {
                  setComplaint("");
                  setNote("Complaint sent to Admin.");
                }
              });
            }}
          >
            <textarea className="input min-h-20" value={complaint} onChange={(event) => setComplaint(event.target.value)} placeholder="Tell Admin what went wrong" />
            <button className="btn-primary w-full" disabled={complaint.trim().length < 3}>Send complaint</button>
          </form>
          {note && <p className="mt-2 text-sm text-emerald-300">{note}</p>}
        </section>
      )}
    </main>
  );
}

function Stat({ label, value, onClick }: { label: string; value: number; onClick?: () => void }) {
  const body = (
    <>
      <p className="text-lg font-black">{value}</p>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/45">{label}</p>
    </>
  );
  if (!onClick) return <div className="rounded-2xl bg-white/5 px-2 py-3">{body}</div>;
  return <button type="button" className="rounded-2xl bg-white/5 px-2 py-3" onClick={onClick}>{body}</button>;
}
