"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { readStaff } from "@/lib/staff";
import { isUuid } from "@/lib/uuid";

async function staffAdmin() {
  const staff = await readStaff();
  if (!staff.allowed) notFound();
  return createAdminClient();
}

function refresh() {
  revalidatePath("/admin");
  revalidatePath("/feed");
}

export async function setReportStatus(formData: FormData) {
  const admin = await staffAdmin();
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status"));
  if (!isUuid(id) || !["open", "dismissed", "actioned"].includes(status)) return;
  await admin.from("reports").update({ status }).eq("id", id);
  refresh();
}

export async function banUser(formData: FormData) {
  const admin = await staffAdmin();
  const userId = String(formData.get("userId") || "");
  if (!isUuid(userId)) return;
  await admin.from("profiles").update({ is_banned: true }).eq("id", userId);
  await admin.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
  await admin.from("reports").update({ status: "actioned" }).eq("reported", userId).eq("status", "open");
  refresh();
}

export async function unbanUser(formData: FormData) {
  const admin = await staffAdmin();
  const userId = String(formData.get("userId") || "");
  if (!isUuid(userId)) return;
  await admin.from("profiles").update({ is_banned: false }).eq("id", userId);
  await admin.auth.admin.updateUserById(userId, { ban_duration: "none" });
  refresh();
}

export async function removePost(formData: FormData) {
  const admin = await staffAdmin();
  const id = String(formData.get("id") || "");
  if (!isUuid(id)) return;
  await admin.from("posts").delete().eq("id", id);
  await admin.from("content_reports").update({ status: "actioned" }).eq("target_type", "post").eq("target_id", id);
  refresh();
}

export async function removeComment(formData: FormData) {
  const admin = await staffAdmin();
  const id = String(formData.get("id") || "");
  if (!isUuid(id)) return;
  await admin.from("post_comments").delete().eq("id", id);
  await admin.from("content_reports").update({ status: "actioned" }).eq("target_type", "comment").eq("target_id", id);
  refresh();
}

export async function setContentReportStatus(formData: FormData) {
  const admin = await staffAdmin();
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  if (!isUuid(id) || !["open", "dismissed", "actioned"].includes(status)) return;
  await admin.from("content_reports").update({ status }).eq("id", id);
  refresh();
}

export async function setComplaintStatus(formData: FormData) {
  const admin = await staffAdmin();
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  if (!isUuid(id) || !["open", "reviewed"].includes(status)) return;
  await admin.from("complaints").update({ status }).eq("id", id);
  refresh();
}

export async function reviewKyc(formData: FormData) {
  const admin = await staffAdmin();
  const id = String(formData.get("id") || "");
  const userId = String(formData.get("userId") || "");
  const status = String(formData.get("status") || "");
  if (!isUuid(id) || (userId && !isUuid(userId)) || (status !== "approved" && status !== "rejected")) return;
  await admin.from("kyc_submissions").update({ status }).eq("id", id);
  if (userId) await admin.from("profiles").update({ kyc_status: status }).eq("id", userId);
  refresh();
}

export async function reviewTransfer(formData: FormData) {
  const admin = await staffAdmin();
  const id = String(formData.get("id") || "");
  const userId = String(formData.get("userId") || "");
  const plan = String(formData.get("plan") || "");
  const status = String(formData.get("status") || "");
  if (!isUuid(id) || (userId && !isUuid(userId)) || (status !== "approved" && status !== "rejected")) return;
  await admin.from("bank_transfers").update({ status, reviewed_at: new Date().toISOString() }).eq("id", id);
  if (status === "approved" && userId) {
    await admin.from("profiles").update({
      blue_tick: true,
      premium_plan: ["monthly", "fast_track", "yearly"].includes(plan) ? plan : "monthly",
      premium_since: new Date().toISOString(),
    }).eq("id", userId);
  }
  refresh();
}

export async function reviewWithdrawal(formData: FormData) {
  const admin = await staffAdmin();
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  if (!isUuid(id) || (status !== "approved" && status !== "rejected")) return;
  await admin.from("withdrawal_requests").update({ status }).eq("id", id);
  refresh();
}

export async function awardPrivileges(formData: FormData) {
  const admin = await staffAdmin();
  const userId = String(formData.get("userId") || "");
  if (!isUuid(userId)) return;
  const plan = String(formData.get("plan") || "");
  const update: Record<string, unknown> = {};
  if (formData.get("blueTick") === "on") update.blue_tick = true;
  if (formData.get("removeBlue") === "on") update.blue_tick = false;
  if (plan === "clear") update.premium_plan = null;
  if (["monthly", "fast_track", "yearly"].includes(plan)) {
    update.premium_plan = plan;
    update.premium_since = new Date().toISOString();
    update.blue_tick = true;
  }
  if (!Object.keys(update).length) return;
  await admin.from("profiles").update(update).eq("id", userId);
  refresh();
}

export async function setAccountTitle(formData: FormData) {
  const admin = await staffAdmin();
  const userId = String(formData.get("userId") || "");
  const title = String(formData.get("title") || "").trim().slice(0, 24);
  if (!isUuid(userId)) return;
  if (title && (title.toLowerCase() === "founder" || title.toLowerCase() === "golden founder")) return;
  await admin.from("profiles").update({ account_title: title || null }).eq("id", userId);
  refresh();
}

export async function sendAnnouncement(formData: FormData) {
  const admin = await staffAdmin();
  const title = String(formData.get("title") || "").trim().slice(0, 120);
  const body = String(formData.get("body") || "").trim().slice(0, 280);
  if (title.length < 2) return;
  const { data: users } = await admin.from("profiles").select("id").eq("onboarded", true).not("username", "is", null);
  const rows = (users ?? []).map((user) => ({
    user_id: user.id as string,
    kind: "alert",
    title,
    body: body || null,
    href: "/notifications",
  }));
  for (let index = 0; index < rows.length; index += 200) {
    await admin.from("notifications").insert(rows.slice(index, index + 200));
  }
  refresh();
}
