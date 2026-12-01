const USERNAME = /^[a-z0-9_]{3,20}$/;

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase().replace(/^@/, "");
}

/** A real handle chosen after registration. The generic word "member" is not one. */
export function isChosenUsername(value: string | null | undefined): boolean {
  const name = normalizeUsername(value || "");
  return USERNAME.test(name) && name !== "member";
}

export function usernameError(value: string): string | null {
  const name = normalizeUsername(value);
  if (!name) return "Choose a username before you can use Luckey.";
  if (name === "member") return "Choose your own username. \"member\" is not allowed.";
  if (!USERNAME.test(name)) return "Use 3–20 letters, numbers, or underscores.";
  return null;
}
