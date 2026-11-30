"use client";

import Link from "next/link";
import { useFeedPosts } from "@/lib/demo/feed-store";
import { useLocalBookmarks } from "@/components/social/PostTools";

export function DemoSaved({ viewer }: { viewer: string }) {
  const posts = useFeedPosts();
  const { ids } = useLocalBookmarks();
  const saved = posts.filter((post) => ids.includes(post.id) && post.feedVisible);
  return (
    <main className="px-4">
      <h1 className="text-2xl font-extrabold">Saved</h1>
      <p className="mt-1 text-sm text-ink/55">Bookmarks stay on this device until Supabase is connected. Signed in as @{viewer}.</p>
      <div className="mt-4 space-y-2">
        {saved.length === 0 && <p className="card text-sm text-ink/50">Nothing saved yet. Use the … menu on a post.</p>}
        {saved.map((post) => (
          <Link key={post.id} href={`/post/${post.id}`} className="card block text-sm">{post.body || "Repost"}</Link>
        ))}
      </div>
    </main>
  );
}
