export type MentionPerson = {
  id: string;
  username: string;
  displayName: string;
  followed: boolean;
  celeb: boolean;
};

const NAME = /^[a-z0-9_]{3,20}$/;

export function normalizeHandle(value: string): string {
  return value.toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_]/g, "");
}

/** Edit distance, used only to test whether a typed handle is close to a real one. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + cost);
      previous = current;
    }
  }
  return row[b.length];
}

/** 1 when the strings are the same. Compared with the longer string so a short guess cannot score as a full match. */
export function usernameSimilarity(query: string, username: string): number {
  const q = normalizeHandle(query);
  const u = normalizeHandle(username);
  if (!q || !u) return 0;
  if (q === u) return 1;
  return 1 - levenshtein(q, u) / Math.max(q.length, u.length);
}

/**
 * A suggestion while typing.
 * A prefix shows as the letters arrive. Anything else must match at least 70% of the username.
 */
export function isMentionMatch(query: string, username: string): boolean {
  const q = normalizeHandle(query);
  const u = normalizeHandle(username);
  if (!NAME.test(u)) return false;
  if (!q) return true;
  if (u.startsWith(q)) return true;
  return usernameSimilarity(q, u) >= 0.7;
}

/** The @handle being typed at the end of a post, or null when the cursor is not in a tag. */
export function activeMentionQuery(text: string): string | null {
  const match = text.match(/(^|\s)@([a-z0-9_]{0,20})$/i);
  if (!match) return null;
  return match[2].toLowerCase();
}

export function replaceActiveMention(text: string, username: string): string {
  const handle = normalizeHandle(username);
  if (!NAME.test(handle)) return text;
  if (activeMentionQuery(text) === null && !/@[a-z0-9_]*$/i.test(text)) return `${text}@${handle} `;
  return text.replace(/@[a-z0-9_]*$/i, `@${handle} `);
}

export function extractMentions(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(/(^|\s)@([a-z0-9_]{3,20})\b/gi)) {
    const name = match[2].toLowerCase();
    if (name !== "member") found.add(name);
  }
  return [...found];
}

/**
 * Followed accounts first, then celebs from that circle.
 * People outside the circle are dropped even if the letters look similar.
 */
export function rankMentions(people: MentionPerson[], query: string, limit = 8): MentionPerson[] {
  const seen = new Set<string>();
  const pool = people.filter((person) => {
    if (!person.followed && !person.celeb) return false;
    if (!isMentionMatch(query, person.username)) return false;
    const key = person.username.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  pool.sort((a, b) => {
    if (a.followed !== b.followed) return a.followed ? -1 : 1;
    const byScore = usernameSimilarity(query, b.username) - usernameSimilarity(query, a.username);
    if (byScore) return byScore;
    return a.username.localeCompare(b.username);
  });
  return pool.slice(0, limit);
}
