"use server";

import { isSupabaseConfigured } from "@/lib/config";
import { PEOPLE } from "@/lib/demo/data";
import { readPersona } from "@/lib/demo/persona";
import { rankMentions, type MentionPerson } from "@/lib/mentions";
import { createClient } from "@/lib/supabase/server";

export async function suggestMentions(query: string): Promise<MentionPerson[]> {
  const text = query.slice(0, 20);
  if (!isSupabaseConfigured()) {
    const me = await readPersona();
    const people = PEOPLE.filter((person) => person.username !== me.username).map((person) => ({
      id: person.id,
      username: person.username,
      displayName: person.displayName,
      followed: me.follows.includes(person.username),
      celeb: person.blueTick || person.username === "yagyok",
    }));
    return rankMentions(people, text);
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const pooled = await supabase.rpc("mention_pool");
  if (!pooled.error && pooled.data) {
    return rankMentions(pooled.data as MentionPerson[], text);
  }
  const [{ data: follows }, { data: likes }, { data: comments }, profiles] = await Promise.all([
    supabase.from("follows").select("following_id").eq("follower_id", user.id),
    supabase.from("post_likes").select("post_id").eq("user_id", user.id).limit(40),
    supabase.from("post_comments").select("post_id").eq("author_id", user.id).limit(40),
    supabase.rpc("public_profiles"),
  ]);
  if (profiles.error || !profiles.data) return [];
  const followed = new Set((follows ?? []).map((row) => row.following_id as string));
  const postIds = [...new Set([...(likes ?? []), ...(comments ?? [])].map((row) => row.post_id as string))];
  const { data: touched } = postIds.length
    ? await supabase.from("posts").select("author_id").in("id", postIds)
    : { data: [] as { author_id: string }[] };
  const interacted = new Set((touched ?? []).map((row) => row.author_id as string));
  const people = (profiles.data as Array<{ id: string; username: string | null; display_name: string | null; blue_tick: boolean | null; is_founder: boolean | null; account_title?: string | null }>)
    .filter((row) => row.id !== user.id && row.username)
    .map((row) => {
      const isFollowed = followed.has(row.id);
      const celeb = Boolean(row.blue_tick || row.is_founder || row.account_title) && interacted.has(row.id);
      return {
        id: row.id,
        username: row.username || "",
        displayName: row.display_name || row.username || "",
        followed: isFollowed,
        celeb: !isFollowed && celeb,
      };
    });
  return rankMentions(people, text);
}
