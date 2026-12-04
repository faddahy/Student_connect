import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { Thread } from "./Thread";

export const dynamic = "force-dynamic";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireUser();
  if (!session.supabase || !isSupabaseConfigured()) notFound();
  const supabase = await createClient();
  const { data: conversation } = await supabase.from("conversations").select("id, user_low, user_high").eq("id", id).maybeSingle();
  if (!conversation) notFound();
  if (conversation.user_low !== session.user.id && conversation.user_high !== session.user.id) notFound();
  const { data: messages } = await supabase
    .from("conversation_messages")
    .select("id, sender, body, created_at")
    .eq("conversation_id", id)
    .order("created_at", { ascending: true });
  return (
    <Thread
      conversationId={id}
      selfId={session.user.id}
      blueTick={Boolean(session.profile?.blue_tick)}
      messages={(messages ?? []).map((row) => ({
        id: row.id as string,
        sender: row.sender as string,
        body: row.body as string,
      }))}
    />
  );
}
