"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAllowedEmail, isSupabaseConfigured, SITE_URL } from "@/lib/config";
import { demoRecoveryAccepted, recoveryCodeError } from "@/lib/recovery-code";
import { safeNext } from "@/lib/safe-path";

async function siteOrigin() {
  const headerList = await headers();
  const origin = headerList.get("origin");
  if (origin && /^https?:\/\//i.test(origin)) return origin.replace(/\/$/, "");
  const host = headerList.get("x-forwarded-host") || headerList.get("host");
  if (host) {
    const proto = headerList.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
    return `${proto}://${host}`;
  }
  return SITE_URL;
}

export type FormState = { error?: string; message?: string };

async function enterDemo(next = "/feed") {
  const jar = await cookies();
  jar.set("fs_persona", "ada", { path: "/", sameSite: "lax" });
  redirect(next);
}

function friendly(msg: string): string {
  if (/email not confirmed/i.test(msg))
    return "Please confirm your email first. Check your inbox and spam folder.";
  if (/invalid login credentials/i.test(msg)) return "Wrong email or password.";
  if (/rate limit/i.test(msg)) return "Too many attempts. Please wait a few minutes and try again.";
  return msg;
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const agreed = formData.get("agree") === "on";

  if (!isAllowedEmail(email)) return { error: "Enter a valid email address. Gmail and any other inbox are welcome." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (!agreed) return { error: "You must confirm you are 18+ and accept the Terms." };
  if (!isSupabaseConfigured()) await enterDemo("/kyc");

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/confirm?next=/onboarding` },
  });
  if (error) return { error: friendly(error.message) };
  return {
    message: `We sent a confirmation link to ${email}. Open it on this device to activate your account (check Spam too).`,
  };
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const next = safeNext(String(formData.get("next") || "/feed"));
  if (!isSupabaseConfigured()) await enterDemo(next);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: friendly(error.message) };
  redirect(next);
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (!isAllowedEmail(email)) return { error: "Enter the email on your account." };
  if (!isSupabaseConfigured()) return { message: "sent" };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/confirm?next=/reset-password`,
  });
  if (error && /rate limit/i.test(error.message)) return { error: "Too many attempts. Please wait a few minutes and try again." };
  return { message: "sent" };
}

/** Recovery OTP. The password box stays closed until this returns without an error. */
export async function verifyRecoveryCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const code = String(formData.get("code") || "").trim();
  if (!isAllowedEmail(email)) return { error: "Enter the email on your account." };
  const codeError = recoveryCodeError(code);
  if (codeError) return { error: codeError };
  if (!isSupabaseConfigured()) {
    if (demoRecoveryAccepted(code)) return { message: "verified" };
    return { error: "That code is not correct." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "recovery" });
  if (error) return { error: "That code is not correct." };
  return { message: "verified" };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") || "");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (!isSupabaseConfigured()) await enterDemo("/feed");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: friendly(error.message) };
  redirect("/feed");
}
