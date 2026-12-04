import type { PostKind, PremiumPlan, Region } from "@/lib/engine";
import type { Gender } from "@/lib/types";

export type PersonaId = "ada" | "tunde" | "yagyok";

export interface DemoPerson {
  id: string;
  username: string;
  displayName: string;
  email: string;
  bio: string;
  region: Region;
  nigerian: boolean;
  blueTick: boolean;
  admin: boolean;
  earningsNgn: number;
  plan: PremiumPlan | null;
  straightPremiumMonths: number;
  straightActiveDays: number;
  kyc: "approved" | "pending" | "none";
  gender: Gender;
  age: number;
  department: string;
  level: number;
  interests: string[];
  color: string;
  follows: string[];
}

export interface DemoComment {
  id: string;
  author: string;
  body: string;
  parentId?: string;
  likes?: string[];
  dislikes?: string[];
}

export interface DemoPost {
  id: string;
  author: string;
  kind: PostKind;
  body: string;
  originalId?: string;
  groupSlug?: string;
  likes: string[];
  dislikes?: string[];
  comments: DemoComment[];
  /** Hidden originals exist so an ad can be reposted without leaving its slot. */
  feedVisible?: boolean;
  sponsored?: boolean;
  viewedBy?: string[];
  shares: number;
  views: number;
  hoursAgo: number;
}

export interface HouseAd {
  id: string;
  username: string;
  name: string;
  copy: string;
  cta: string;
  color: string;
  impressions: number;
  clicks: number;
  spendNgn: number;
}

export interface DemoTransfer {
  id: string;
  username: string;
  region: Region;
  plan: PremiumPlan;
  amountLabel: string;
  reference: string;
  submittedHoursAgo: number;
  status: "pending" | "approved" | "rejected";
}

export interface DemoConfession {
  id: string;
  to: string;
  body: string;
  public: boolean;
  hoursAgo: number;
}

export function avatarUri(label: string, bg: string): string {
  const safe = label.replace(/[<>&"]/g, "").slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" rx="36" fill="${bg}"/><text x="80" y="96" text-anchor="middle" font-family="ui-sans-serif,system-ui" font-size="58" font-weight="700" fill="white">${safe}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const PEOPLE: DemoPerson[] = [
  {
    id: "u_yagyok",
    username: "yagyok",
    displayName: "Yagyok",
    email: "yagyok@gmail.com",
    bio: "Founder of Luckey. Building a text-first home for West Africa and everyone who finds us.",
    region: "nigeria",
    nigerian: true,
    blueTick: true,
    admin: true,
    earningsNgn: 48200,
    plan: "fast_track",
    straightPremiumMonths: 6,
    straightActiveDays: 120,
    kyc: "approved",
    gender: "man",
    age: 29,
    department: "Computer Science",
    level: 500,
    interests: ["Startups", "Coding", "Afrobeats"],
    color: "#2563eb",
    follows: [],
  },
  {
    id: "u_ada",
    username: "ada",
    displayName: "Adaeze",
    email: "adaeze.okafor@gmail.com",
    bio: "Product designer in Abuja. I write short notes, play Whot badly, and read every quote I contribute to.",
    region: "nigeria",
    nigerian: true,
    blueTick: true,
    admin: false,
    earningsNgn: 6400,
    plan: "fast_track",
    straightPremiumMonths: 1,
    straightActiveDays: 18,
    kyc: "approved",
    gender: "woman",
    age: 24,
    department: "Information Technology",
    level: 400,
    interests: ["Design", "Afrobeats", "Reading"],
    color: "#7c3aed",
    follows: ["yagyok"],
  },
  {
    id: "u_tunde",
    username: "tunde",
    displayName: "Tunde",
    email: "tunde.balogun@gmail.com",
    bio: "Free member. I mostly distribute posts worth reading twice.",
    region: "nigeria",
    nigerian: true,
    blueTick: false,
    admin: false,
    earningsNgn: 0,
    plan: "monthly",
    straightPremiumMonths: 1,
    straightActiveDays: 6,
    kyc: "pending",
    gender: "man",
    age: 22,
    department: "Electrical & Electronics Engineering",
    level: 300,
    interests: ["Football", "Music", "Tech"],
    color: "#0f766e",
    follows: ["yagyok", "ada"],
  },
  {
    id: "u_chika",
    username: "chika",
    displayName: "Chika",
    email: "chika.n@gmail.com",
    bio: "Blue tick. I quote posts instead of arguing in the replies.",
    region: "nigeria",
    nigerian: true,
    blueTick: true,
    admin: false,
    earningsNgn: 2100,
    plan: "monthly",
    straightPremiumMonths: 3,
    straightActiveDays: 40,
    kyc: "approved",
    gender: "woman",
    age: 23,
    department: "Architecture",
    level: 300,
    interests: ["Art", "Movies", "Photography"],
    color: "#db2777",
    follows: ["yagyok"],
  },
  {
    id: "u_kwame",
    username: "kwame",
    displayName: "Kwame",
    email: "kwame.mensah@gmail.com",
    bio: "Accra. Yearly African plan, still counting active days.",
    region: "africa",
    nigerian: false,
    blueTick: false,
    admin: false,
    earningsNgn: 0,
    plan: "yearly",
    straightPremiumMonths: 2,
    straightActiveDays: 12,
    kyc: "approved",
    gender: "man",
    age: 26,
    department: "Other",
    level: 400,
    interests: ["Business", "Football", "Travel"],
    color: "#b45309",
    follows: ["yagyok"],
  },
  {
    id: "u_lena",
    username: "lena",
    displayName: "Lena",
    email: "lena.okoye@gmail.com",
    bio: "London. Foreign yearly plan, fast-track days completed, waiting on receipt approval.",
    region: "foreign",
    nigerian: false,
    blueTick: false,
    admin: false,
    earningsNgn: 0,
    plan: "yearly",
    straightPremiumMonths: 1,
    straightActiveDays: 30,
    kyc: "approved",
    gender: "woman",
    age: 27,
    department: "Other",
    level: 500,
    interests: ["Reading", "Travel", "Cooking"],
    color: "#0369a1",
    follows: ["yagyok", "ada"],
  },
  {
    id: "u_nora",
    username: "nora",
    displayName: "Nora",
    email: "nora.bello@gmail.com",
    bio: "I post in public groups. Blocks do not hide those.",
    region: "nigeria",
    nigerian: true,
    blueTick: true,
    admin: false,
    earningsNgn: 900,
    plan: "monthly",
    straightPremiumMonths: 4,
    straightActiveDays: 50,
    kyc: "approved",
    gender: "woman",
    age: 25,
    department: "Mass Communication",
    level: 400,
    interests: ["Poetry", "Comedy", "Music"],
    color: "#be123c",
    follows: ["yagyok"],
  },
  {
    id: "u_zara",
    username: "zara",
    displayName: "Zara",
    email: "zara.secret@gmail.com",
    bio: "Verified Secret Zone creator.",
    region: "nigeria",
    nigerian: true,
    blueTick: true,
    admin: false,
    earningsNgn: 14000,
    plan: "fast_track",
    straightPremiumMonths: 5,
    straightActiveDays: 90,
    kyc: "approved",
    gender: "woman",
    age: 28,
    department: "Other",
    level: 500,
    interests: ["Dancing", "Fashion"],
    color: "#9d174d",
    follows: ["yagyok"],
  },
];

export const BLOCKS: Array<[string, string]> = [["ada", "nora"]];

export const GROUPS = [
  {
    slug: "campus-builders",
    name: "Campus Builders",
    about: "A public group for people shipping small products. Blocks do not hide posts here.",
    members: ["ada", "nora", "yagyok", "tunde", "chika"],
  },
];

/** No sample posts. Real people post. An empty list is the correct starting feed. */
export const POSTS: DemoPost[] = [];

/** No sample house ads. Sponsored cards come from the advertiser tables only. */
export const ADS: HouseAd[] = [];

export const TRANSFERS: DemoTransfer[] = [
  {
    id: "tr_tunde",
    username: "tunde",
    region: "nigeria",
    plan: "monthly",
    amountLabel: "₦1,000",
    reference: "FS-TUNDE-1044",
    submittedHoursAgo: 6,
    status: "pending",
  },
  {
    id: "tr_kwame",
    username: "kwame",
    region: "africa",
    plan: "yearly",
    amountLabel: "₦10,000",
    reference: "FS-KWAME-8831",
    submittedHoursAgo: 20,
    status: "pending",
  },
  {
    id: "tr_lena",
    username: "lena",
    region: "foreign",
    plan: "yearly",
    amountLabel: "$10",
    reference: "FS-LENA-2201",
    submittedHoursAgo: 3,
    status: "pending",
  },
];

/** No sample anonymous notes. */
export const CONFESSIONS: DemoConfession[] = [];

/** No sample Secret Zone channels. Creators upload their own teasers. */
export const SECRET_CREATORS: Array<{ username: string; title: string; about: string; subscribers: number }> = [];

export const BANK = {
  bank: "GTBank",
  accountName: "Yagyok Faddah",
  accountNumber: "0655406168",
  narration: "Your @username and the plan (monthly, fast-track, or yearly)",
};

export function personByUsername(username: string): DemoPerson | undefined {
  return PEOPLE.find((person) => person.username === username);
}

export function isBlocked(a: string, b: string): boolean {
  return BLOCKS.some(([left, right]) => (left === a && right === b) || (left === b && right === a));
}

export function sharesGroup(a: string, b: string): boolean {
  return GROUPS.some((group) => group.members.includes(a) && group.members.includes(b));
}

/** Ada already has a dating hold on Chika, placed 12 hours ago (36 hours left). */
export const DEMO_DATE_HOLD = {
  from: "ada",
  to: "chika",
  placedHoursAgo: 12,
};
