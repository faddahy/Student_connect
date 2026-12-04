export function recoveryCodeError(code: string): string | null {
  if (!/^\d{6}$/.test(code.trim())) return "Enter the 6-digit code from the email.";
  return null;
}

/** Demo only, when Supabase is not configured. Any other code stays rejected. */
export function demoRecoveryAccepted(code: string): boolean {
  return code.trim() === "123456";
}
