import { LiveFeed } from "@/components/social/LiveFeed";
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
  return <LiveFeed viewerId={session.user.id} posts={[]} ads={[]} />;
}
