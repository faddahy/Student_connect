import Link from "next/link";
import { notFound } from "next/navigation";
import { isBlocked, personByUsername, sharesGroup } from "@/lib/demo/data";
import { blockView } from "@/lib/engine";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { ProfileView } from "@/components/social/ProfileView";
import { LiveProfile } from "@/components/social/LiveProfile";
import { loadProfileBundle } from "@/lib/social/load";

export const metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function UserPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const session = await requireUser();
  if (session.supabase && isSupabaseConfigured()) {
    const bundle = await loadProfileBundle(session.supabase, username, session.user.id).catch(() => null);
    if (!bundle) notFound();
    return (
      <LiveProfile
        person={bundle.author}
        self={bundle.author.id === session.user.id}
        followers={bundle.followers}
        following={bundle.following}
        posts={bundle.posts}
        replies={bundle.replies}
        liked={bundle.liked}
        viewerFollows={bundle.viewerFollows}
      />
    );
  }
  const person = personByUsername(username);
  if (!person) notFound();
  const viewer = session.persona?.username ?? "ada";
  const blocked = viewer !== person.username && isBlocked(viewer, person.username);
  const view = blockView(blocked, sharesGroup(viewer, person.username));

  if (!view.canViewProfile && viewer !== person.username) {
    return (
      <main className="px-4">
        <h1 className="text-2xl font-extrabold">Profile unavailable</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink/70">
          You and @{person.username} have a block in place, so this profile, DMs, and direct interactions are closed.
        </p>
        {view.canSeePublicGroupPost && (
          <Link href="/groups/campus-builders" className="btn-primary mt-5">See the shared public group</Link>
        )}
      </main>
    );
  }

  return <ProfileView person={person} viewer={viewer} self={viewer === person.username} />;
}
