import { requireUser } from "@/lib/session";
import { ProfileView } from "@/components/social/ProfileView";
import { LiveProfile } from "@/components/social/LiveProfile";
import { personByUsername } from "@/lib/demo/data";
import type { DemoPerson } from "@/lib/demo/data";
import type { Region } from "@/lib/engine";
import { isSupabaseConfigured } from "@/lib/config";
import { loadProfileBundle } from "@/lib/social/load";

export const metadata = { title: "Your profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireUser();
  const { profile } = session;
  if (!profile) return null;
  if (session.supabase && isSupabaseConfigured() && profile.username) {
    const bundle = await loadProfileBundle(session.supabase, profile.username, session.user.id).catch(() => null);
    if (bundle) {
      return (
        <LiveProfile
          person={bundle.author}
          self
          followers={bundle.followers}
          following={bundle.following}
          posts={bundle.posts}
          replies={bundle.replies}
          liked={bundle.liked}
          viewerFollows={false}
        />
      );
    }
  }
  const person = session.persona ?? personByUsername(profile.username || "") ?? profileAsPerson(profile);
  return <ProfileView person={person} viewer={person.username} self profile={profile} />;
}

function profileAsPerson(profile: NonNullable<Awaited<ReturnType<typeof requireUser>>["profile"]>): DemoPerson {
  return {
    id: profile.id,
    username: profile.username || "you",
    displayName: profile.display_name || "You",
    email: profile.email,
    bio: profile.bio || "",
    region: (profile.region as Region) || "nigeria",
    nigerian: profile.region !== "foreign" && profile.region !== "africa",
    blueTick: Boolean(profile.blue_tick),
    admin: Boolean(profile.is_founder),
    earningsNgn: profile.earnings_ngn ?? 0,
    plan: (profile.premium_plan as DemoPerson["plan"]) ?? null,
    straightPremiumMonths: profile.straight_premium_months ?? 0,
    straightActiveDays: profile.straight_active_days ?? 0,
    kyc: profile.kyc_status === "approved" || profile.kyc_status === "pending" ? profile.kyc_status : "none",
    gender: profile.gender || "woman",
    age: 21,
    department: profile.department || "Other",
    level: profile.level || 100,
    interests: profile.interests,
    color: "#2563eb",
    follows: ["yagyok"],
  };
}
