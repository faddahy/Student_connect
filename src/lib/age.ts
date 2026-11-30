export const MIN_ACCOUNT_AGE = 13;
export const ADULT_AGE = 18;

export function ageFromDob(dob: string | null | undefined, now = new Date()): number | null {
  if (!dob) return null;
  const born = new Date(`${dob.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(born.getTime())) return null;
  let age = now.getFullYear() - born.getFullYear();
  const beforeBirthday = now.getMonth() < born.getMonth() || (now.getMonth() === born.getMonth() && now.getDate() < born.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function isAdult(dob: string | null | undefined, now = new Date()): boolean {
  const age = ageFromDob(dob, now);
  return age !== null && age >= ADULT_AGE;
}

export function dobLimit(years: number, now = new Date()): string {
  const copy = new Date(now);
  copy.setFullYear(copy.getFullYear() - years);
  return copy.toISOString().slice(0, 10);
}
