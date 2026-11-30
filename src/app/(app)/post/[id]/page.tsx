import { PostDetail } from "@/components/social/PostDetail";
import { LivePost } from "@/components/social/LivePost";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { loadPost } from "@/lib/social/load";

export const metadata = { title: "Post" };
export const dynamic = "force-dynamic";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireUser();
  if (session.supabase && isSupabaseConfigured()) {
    const live = await loadPost(session.supabase, id, session.user.id);
    if (!live.post) {
      return (
        <main className="px-4">
          <h1 className="text-2xl font-extrabold">Post unavailable</h1>
          {live.warning && <p className="mt-2 text-sm text-amber-100">{live.warning}</p>}
          <Link href="/feed" className="btn-ghost mt-4">Back to feed</Link>
        </main>
      );
    }
    return <LivePost viewerId={session.user.id} post={live.post} original={live.original} comments={live.comments} />;
  }
  const viewer = session.persona?.username ?? session.profile?.username ?? "ada";
  return <PostDetail id={id} viewer={viewer} />;
}
