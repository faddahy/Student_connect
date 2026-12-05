"use server";

import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

async function viewer() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." as const };
  const { data: profile } = await supabase.from("profiles").select("blue_tick").eq("id", user.id).maybeSingle();
  return { supabase, userId: user.id, blueTick: Boolean(profile?.blue_tick) };
}

function pair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export async function startConversation(username: string) {
  const name = username.trim().toLowerCase().replace(/^@/, "");
  if (!/^[a-z0-9_]{3,20}$/.test(name)) return { error: "Enter a username." };
  if (!isSupabaseConfigured()) return { error: "Connect Supabase before messages can be saved." };
  const current = await viewer();
  if ("error" in current) return current;
  if (!current.blueTick) return { error: "Only blue tick members can start a message." };
  const { data: people, error: peopleError } = await current.supabase.rpc("public_profiles");
  if (peopleError) return { error: peopleError.message };
  const other = (people as Array<{ id: string; username: string | null }> | null)?.find((person) => person.username === name);
  if (!other) return { error: "No onboarded account uses that username." };
  if (other.id === current.userId) return { error: "You cannot message yourself." };
  const [low, high] = pair(current.userId, other.id);
  const existing = await current.supabase.from("conversations").select("id").eq("user_low", low).eq("user_high", high).maybeSingle();
  if (existing.data?.id) return { id: existing.data.id as string };
  const created = await current.supabase.from("conversations").insert({ user_low: low, user_high: high }).select("id").single();
  if (created.error) return { error: created.error.message };
  revalidatePath("/messages");
  return { id: created.data.id as string };
}

export async function sendConversationMessage(conversationId: string, body: string) {
  const text = body.trim().slice(0, 2000);
  if (!isUuid(conversationId)) return { error: "That conversation is not available." };
  if (!text) return { error: "Write a message." };
  if (!isSupabaseConfigured()) return { error: "Connect Supabase before messages can be saved." };
  const current = await viewer();
  if ("error" in current) return current;
  if (!current.blueTick) return { error: "Only blue tick members can send a message." };
  const { error } = await current.supabase.from("conversation_messages").insert({
    conversation_id: conversationId,
    sender: current.userId,
    body: text.slice(0, 2000),
  });
  if (error) return { error: error.message };
  revalidatePath(`/messages/${conversationId}`);
  return { ok: true as const };
}
