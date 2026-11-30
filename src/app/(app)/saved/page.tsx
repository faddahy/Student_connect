import { LiveFeed } from "@/components/social/LiveFeed";
import { DemoSaved } from "@/components/social/DemoSaved";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { loadBookmarks } from "@/lib/social/load";

export const metadata = { title: "Saved" };
export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const session = await requireUser();
  if (session.supabase && isSupabaseConfigured()) {
    const posts = await loadBookmarks(session.supabase, session.user.id).catch(() => []);
    return <LiveFeed viewerId={session.user.id} posts={posts} ads={[]} savedOnly />;
  }
  return <DemoSaved viewer={session.persona?.username ?? "ada"} />;
}
