import { NotificationCenter } from "@/components/social/NotificationCenter";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { loadNotifications, normalizeTabs } from "@/lib/social/load";

export const metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const session = await requireUser();
  const items = session.supabase && isSupabaseConfigured()
    ? await loadNotifications(session.supabase, session.user.id).catch(() => [])
    : [];
  const tabs = normalizeTabs(session.profile?.notification_tabs);
  return <NotificationCenter items={items} initialTabs={tabs} />;
}
