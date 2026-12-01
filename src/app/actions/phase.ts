"use server";

import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/config";
import { isFounderAccount } from "@/lib/founder";
import { isAdult } from "@/lib/age";
import { validateTeasers } from "@/lib/teasers";
import { createAdminClient, isAdminEmail } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { NOTIFICATION_TABS, type NotificationTab } from "@/lib/social/types";

async function current() {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." as const };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." as const };
  return { supabase, user };
}

function refresh(paths: string[]) {
  for (const path of paths) revalidatePath(path);
}

export async function publishPost(body: string) {
  const text = body.trim();
  if (text.length < 1) return { error: "Write something first." };
  const session = await current();
  if ("error" in session) return session;
  const { error } = await session.supabase.from("posts").insert({
    author_id: session.user.id,
    kind: "original",
    body: text.slice(0, 500),
  });
  if (error) return { error: error.message };
  refresh(["/feed"]);
  return { ok: true as const };
}

export async function togglePostLike(postId: string, on: boolean) {
  const session = await current();
  if ("error" in session) return session;
  const query = session.supabase.from("post_likes");
  const { error } = on
    ? await query.insert({ post_id: postId, user_id: session.user.id })
    : await query.delete().eq("post_id", postId).eq("user_id", session.user.id);
  if (error) return { error: error.message };
  refresh(["/feed", `/post/${postId}`]);
  return { ok: true as const };
}

export async function togglePostDislike(postId: string, on: boolean) {
  const session = await current();
  if ("error" in session) return session;
  const query = session.supabase.from("post_dislikes");
  const { error } = on
    ? await query.insert({ post_id: postId, user_id: session.user.id })
    : await query.delete().eq("post_id", postId).eq("user_id", session.user.id);
  if (error) return { error: error.message };
  refresh(["/feed", `/post/${postId}`]);
  return { ok: true as const };
}

export async function repostPost(postId: string, mode: "distribute" | "contribute", quote: string) {
  const session = await current();
  if ("error" in session) return session;
  const body = mode === "contribute" ? quote.trim().slice(0, 500) : "";
  if (mode === "contribute" && body.length < 1) return { error: "Add a quote." };
  const { error } = await session.supabase.from("posts").insert({
    author_id: session.user.id,
    kind: mode,
    body,
    original_post_id: postId,
  });
  if (error) return { error: error.message };
  refresh(["/feed"]);
  return { ok: true as const };
}

export async function addPostComment(postId: string, body: string, parentId?: string) {
  const text = body.trim();
  if (text.length < 1) return { error: "Write a comment." };
  const session = await current();
  if ("error" in session) return session;
  const { error } = await session.supabase.from("post_comments").insert({
    post_id: postId,
    author_id: session.user.id,
    body: text.slice(0, 500),
    parent_id: parentId || null,
  });
  if (error) return { error: error.message };
  refresh([`/post/${postId}`, "/notifications"]);
  return { ok: true as const };
}

export async function toggleBookmark(postId: string, on: boolean) {
  const session = await current();
  if ("error" in session) return session;
  const query = session.supabase.from("bookmarks");
  const { error } = on
    ? await query.insert({ post_id: postId, user_id: session.user.id })
    : await query.delete().eq("post_id", postId).eq("user_id", session.user.id);
  if (error) return { error: error.message };
  refresh(["/feed", `/post/${postId}`, "/saved"]);
  return { ok: true as const };
}

export async function deletePost(postId: string) {
  const session = await current();
  if ("error" in session) return session;
  const { error } = await session.supabase.from("posts").delete().eq("id", postId);
  if (error) return { error: error.message };
  refresh(["/feed", "/saved"]);
  return { ok: true as const };
}

export async function recordShare(postId: string, mode: "text" | "image") {
  const session = await current();
  if ("error" in session) return { ok: true as const };
  await session.supabase.from("post_shares").insert({ post_id: postId, user_id: session.user.id, mode });
  refresh([`/post/${postId}`]);
  return { ok: true as const };
}

export async function recordPostView(postId: string) {
  const session = await current();
  if ("error" in session) return { ok: true as const };
  await session.supabase.from("post_views").upsert({ post_id: postId, user_id: session.user.id }, { onConflict: "post_id,user_id" });
  return { ok: true as const };
}

export async function setFollow(userId: string, on: boolean) {
  const session = await current();
  if ("error" in session) return session;
  if (userId === session.user.id) return { error: "You cannot follow yourself." };
  const query = session.supabase.from("follows");
  const { error } = on
    ? await query.insert({ follower_id: session.user.id, following_id: userId })
    : await query.delete().eq("follower_id", session.user.id).eq("following_id", userId);
  if (error) return { error: error.message };
  refresh(["/feed"]);
  return { ok: true as const };
}

export async function joinGroup(groupId: string, slug: string) {
  const session = await current();
  if ("error" in session) return session;
  const { error } = await session.supabase.from("group_members").insert({ group_id: groupId, user_id: session.user.id });
  if (error) return { error: error.message };
  refresh(["/groups", `/groups/${slug}`]);
  return { ok: true as const };
}

export async function followFounder() {
  const session = await current();
  if ("error" in session) return { ok: true as const };
  await session.supabase.rpc("follow_founder");
  return { ok: true as const };
}

export async function saveNotificationTabs(tabs: NotificationTab[]) {
  const unique = tabs.filter((tab, index) => NOTIFICATION_TABS.includes(tab) && tabs.indexOf(tab) === index);
  if (unique.length !== 4) return { error: "Keep all four tabs." };
  const session = await current();
  if ("error" in session) return { ok: true as const };
  const { error } = await session.supabase.from("profiles").update({ notification_tabs: unique }).eq("id", session.user.id);
  if (error) return { error: error.message };
  return { ok: true as const };
}

export async function markNotificationsSeen() {
  const session = await current();
  if ("error" in session) return { ok: true as const };
  await session.supabase.from("notifications").update({ status: "seen" }).eq("user_id", session.user.id).eq("status", "unread");
  refresh(["/notifications", "/feed"]);
  return { ok: true as const };
}

export async function markNotificationOpened(id: string) {
  const session = await current();
  if ("error" in session) return session;
  await session.supabase.from("notifications").update({ status: "opened" }).eq("id", id).eq("user_id", session.user.id);
  refresh(["/notifications"]);
  return { ok: true as const };
}

type StaffSession =
  | { ok: false; error: string }
  | { ok: true; supabase: Awaited<ReturnType<typeof createClient>>; userId: string; founder: boolean; admin: boolean };

async function staffClient(): Promise<StaffSession> {
  const session = await current();
  if ("error" in session) return { ok: false, error: session.error ?? "Not signed in." };
  const { data: profile } = await session.supabase
    .from("profiles")
    .select("is_founder, username, role, email")
    .eq("id", session.user.id)
    .single();
  const founder = isFounderAccount(profile ?? { email: session.user.email });
  const admin = isAdminEmail(session.user.email);
  if (!founder && !admin) return { ok: false, error: "Only the founder or an admin can do that." };
  return { ok: true, supabase: session.supabase, userId: session.user.id, founder, admin };
}

export async function createFounderAd(input: { body: string; cta: string; ctaUrl: string }) {
  const copy = input.body.trim();
  if (copy.length < 3) return { error: "Write the ad copy." };
  const staff = await staffClient();
  if (!staff.ok) return { error: staff.error };
  const db = staff.founder ? staff.supabase : createAdminClient();
  const { data: existing } = await db.from("advertisers").select("id").eq("username", "luckey").maybeSingle();
  let advertiserId = existing?.id as string | undefined;
  if (!advertiserId) {
    const created = await db
      .from("advertisers")
      .insert({ username: "luckey", name: "Luckey", owner_id: staff.userId })
      .select("id")
      .single();
    if (created.error) return { error: created.error.message };
    advertiserId = created.data.id as string;
  }
  const { error } = await db.from("ad_campaigns").insert({
    advertiser_id: advertiserId,
    body: copy.slice(0, 280),
    cta: input.cta.trim().slice(0, 40) || "Learn more",
    cta_url: input.ctaUrl.trim().slice(0, 300) || null,
    active: true,
  });
  if (error) return { error: error.message };
  refresh(["/feed", "/admin"]);
  return { ok: true as const };
}

export async function reactToAd(campaignId: string, on: boolean) {
  const session = await current();
  if ("error" in session) return session;
  const query = session.supabase.from("ad_reactions");
  const { error } = on
    ? await query.insert({ campaign_id: campaignId, user_id: session.user.id, reaction: "like" })
    : await query.delete().eq("campaign_id", campaignId).eq("user_id", session.user.id).eq("reaction", "like");
  if (error) return { error: error.message };
  refresh(["/feed"]);
  return { ok: true as const };
}

export async function repostAd(campaignId: string, mode: "distribute" | "contribute", quote: string) {
  const session = await current();
  if ("error" in session) return session;
  const body = mode === "contribute" ? quote.trim().slice(0, 500) : "";
  if (mode === "contribute" && body.length < 1) return { error: "Add a quote." };
  const { error } = await session.supabase.from("posts").insert({
    author_id: session.user.id,
    kind: mode,
    body,
    ad_campaign_id: campaignId,
  });
  if (error) return { error: error.message };
  await session.supabase.from("ad_reactions").insert({ campaign_id: campaignId, user_id: session.user.id, reaction: mode === "distribute" ? "repost" : "quote" });
  refresh(["/feed"]);
  return { ok: true as const };
}

export async function createListing(input: { name: string; brand: string; description: string; price: string; photos: string[] }) {
  const session = await current();
  if ("error" in session) return session;
  const { data: profile } = await session.supabase.from("profiles").select("blue_tick, kyc_status").eq("id", session.user.id).single();
  if (!profile?.blue_tick || profile.kyc_status !== "approved") return { error: "Verification is required before you can list an item." };
  if (input.photos.length < 3 || input.photos.length > 5) return { error: "Add 3 to 5 photos from different angles." };
  const price = input.price.trim() ? Number(input.price) : null;
  if (price !== null && (!Number.isFinite(price) || price < 0)) return { error: "Enter a valid price or leave it blank." };
  const { error } = await session.supabase.from("marketplace_listings").insert({
    seller_id: session.user.id,
    name: input.name.trim().slice(0, 80),
    brand: input.brand.trim().slice(0, 80),
    description: input.description.trim().slice(0, 500),
    price_ngn: price,
    photos: input.photos,
    status: "active",
  });
  if (error) return { error: error.message };
  refresh(["/marketplace"]);
  return { ok: true as const };
}

export async function createFundraiser(input: { title: string; plan: string; target: string; needs: string; images?: string[] }) {
  const session = await current();
  if ("error" in session) return session;
  const target = Number(input.target);
  if (!Number.isFinite(target) || target <= 0) return { error: "Enter a funding target." };
  const lines = input.needs
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 30);
  if (input.title.trim().length < 3) return { error: "Add a title." };
  if (input.plan.trim().length < 20) return { error: "Describe the business plan in a bit more detail." };
  if (!lines.length) return { error: "List the tools, equipment, shop, or other needs, one per line." };
  const images = (input.images ?? []).filter(Boolean).slice(0, 4);
  if ((input.images ?? []).length > 4) return { error: "Add 1 to 4 images." };
  const { data, error } = await session.supabase
    .from("fundraisers")
    .insert({
      owner_id: session.user.id,
      title: input.title.trim().slice(0, 120),
      plan: input.plan.trim().slice(0, 4000),
      target_ngn: target,
      status: "pending",
      images,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  const { error: needsError } = await session.supabase.from("fundraiser_needs").insert(
    lines.map((label, index) => ({ fundraiser_id: data.id, label: label.slice(0, 160), quantity: 1, sort_order: index })),
  );
  if (needsError) return { error: needsError.message };
  refresh(["/fundraiser", "/admin"]);
  return { ok: true as const };
}

export async function submitContribution(input: { fundraiserId: string; amount: string; message: string; receiptPath: string }) {
  const session = await current();
  if ("error" in session) return session;
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter the amount you sent." };
  const { error } = await session.supabase.from("fundraiser_contributions").insert({
    fundraiser_id: input.fundraiserId,
    contributor_id: session.user.id,
    amount_ngn: amount,
    message: input.message.trim().slice(0, 1000) || null,
    receipt_path: input.receiptPath || null,
    status: "pending",
  });
  if (error) return { error: error.message };
  refresh([`/fundraiser/${input.fundraiserId}`, "/admin"]);
  return { ok: true as const };
}

export async function reviewFundraiser(id: string, status: "approved" | "rejected") {
  const staff = await staffClient();
  if (!staff.ok) return { error: staff.error };
  const admin = createAdminClient();
  const { data, error } = await admin.from("fundraisers").update({ status }).eq("id", id).select("owner_id, title").single();
  if (error) return { error: error.message };
  if (status === "approved" && data?.owner_id) {
    await admin.from("notifications").insert({
      user_id: data.owner_id,
      kind: "alert",
      title: "Fundraiser approved",
      body: `${data.title} is now visible in the Fundraiser Zone.`,
      href: `/fundraiser/${id}`,
    });
  }
  refresh(["/fundraiser", "/admin", `/fundraiser/${id}`]);
  return { ok: true as const };
}

export async function verifyContribution(id: string, fundraiserId: string, amount: number, accept: boolean) {
  const staff = await staffClient();
  if (!staff.ok) return { error: staff.error };
  const admin = createAdminClient();
  const { error } = await admin.from("fundraiser_contributions").update({ status: accept ? "verified" : "rejected" }).eq("id", id);
  if (error) return { error: error.message };
  if (accept) {
    const { data } = await admin.from("fundraisers").select("funded_ngn").eq("id", fundraiserId).single();
    const next = Number(data?.funded_ngn ?? 0) + amount;
    await admin.from("fundraisers").update({ funded_ngn: next }).eq("id", fundraiserId);
  }
  refresh(["/fundraiser", "/admin", `/fundraiser/${fundraiserId}`]);
  return { ok: true as const };
}

export async function updateFinance(input: { bankName: string; accountName: string; accountNumber: string; instructions: string }) {
  const staff = await staffClient();
  if (!staff.ok) return { error: staff.error };
  const { error } = await staff.supabase.from("platform_finance").update({
    bank_name: input.bankName.trim().slice(0, 80),
    account_name: input.accountName.trim().slice(0, 80),
    account_number: input.accountNumber.trim().slice(0, 40),
    instructions: input.instructions.trim().slice(0, 400),
  }).eq("id", 1);
  if (error) return { error: error.message };
  refresh(["/fundraiser"]);
  return { ok: true as const };
}

export async function saveCreatorTeasers(input: { images: string[]; videoPath: string | null; attested: boolean; videoSeconds: number | null }) {
  const session = await current();
  if ("error" in session) return session;
  const adult = await assertAdultAction();
  if (!adult.adult) return { error: "Transactional dating stays closed until you are 18." };
  const check = validateTeasers({
    images: input.images.length,
    videos: input.videoPath ? 1 : 0,
    attested: input.attested,
    videoSeconds: input.videoSeconds,
  });
  if (!check.ok) return { error: check.error };
  const { error } = await session.supabase.from("creator_teasers").upsert({
    user_id: session.user.id,
    images: input.images.slice(0, 4),
    video_path: input.videoPath,
    attested: true,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: error.message };
  refresh(["/discover", "/secret"]);
  return { ok: true as const };
}

export async function submitKyc(input: { audience: "nigerian" | "other"; selfiePath: string; documentPath: string }) {
  const session = await current();
  if ("error" in session) return session;
  const { error } = await session.supabase.from("kyc_submissions").insert({
    user_id: session.user.id,
    audience: input.audience,
    selfie_path: input.selfiePath,
    document_path: input.documentPath,
    status: "pending",
  });
  if (error) return { error: error.message };
  await session.supabase.from("profiles").update({ kyc_status: "pending" }).eq("id", session.user.id);
  refresh(["/kyc", "/admin"]);
  return { ok: true as const };
}

export async function submitBankTransfer(input: { region: string; plan: string; amount: number; currency: string; reference: string; receiptPath: string }) {
  const session = await current();
  if ("error" in session) return session;
  if (!input.reference.trim() || !input.receiptPath) return { error: "Add the transfer reference and the receipt." };
  const { error } = await session.supabase.from("bank_transfers").insert({
    user_id: session.user.id,
    region: input.region,
    plan: input.plan,
    amount: input.amount,
    currency: input.currency,
    reference: input.reference.trim().slice(0, 80),
    receipt_path: input.receiptPath,
    status: "pending",
  });
  if (error) return { error: error.message };
  refresh(["/verify", "/admin"]);
  return { ok: true as const };
}

export async function assertAdultAction() {
  const session = await current();
  if ("error" in session) return { adult: false as const };
  const { data } = await session.supabase.from("profiles").select("dob").eq("id", session.user.id).single();
  return { adult: isAdult(data?.dob as string | null) };
}
