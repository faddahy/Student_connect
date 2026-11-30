import { FeedView } from "@/components/social/FeedView";
import { LiveFeed } from "@/components/social/LiveFeed";
import { ADS, POSTS } from "@/lib/demo/data";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { loadFeed } from "@/lib/social/load";

export const metadata = { title: "Feed" };
export const dynamic = "force-dynamic";

export default async function FeedPage() {
  const session = await requireUser();
  if (session.supabase && isSupabaseConfigured()) {
    const live = await loadFeed(session.supabase, session.user.id);
    return <LiveFeed viewerId={session.user.id} posts={live.posts} ads={live.ads} warning={live.warning} />;
  }
  const viewer = session.persona?.username ?? session.profile?.username ?? "ada";
  return (
    <FeedView
      viewer={viewer}
      posts={POSTS}
      ads={ADS}
      banner="Preview mode is on because Supabase is not configured. A connected database shows only real posts."
    />
  );
}
