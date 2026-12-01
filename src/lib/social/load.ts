import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/config";
import type {
  LiveAd,
  LiveAuthor,
  LiveComment,
  LiveFundraiser,
  LiveGroup,
  LiveListing,
  LiveNotification,
  LivePost,
  NotificationTab,
} from "@/lib/social/types";
import { NOTIFICATION_TABS } from "@/lib/social/types";

type DB = SupabaseClient;

type ProfileRow = {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
  photos: string[] | null;
  blue_tick: boolean | null;
  is_founder: boolean | null;
  account_title?: string | null;
};

export function publicObjectUrl(bucket: string, path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http") || path.startsWith("data:")) return path;
  if (!SUPABASE_URL) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}

function authorFrom(row: ProfileRow | undefined, id: string): LiveAuthor {
  const username = row?.username?.trim() || "";
  if (!row || !username || username.toLowerCase() === "member") {
    return {
      id,
      username: "",
      displayName: "Unavailable",
      bio: "",
      photo: null,
      blueTick: false,
      founder: false,
      title: null,
    };
  }
  return {
    id: row.id,
    username,
    displayName: row.display_name?.trim() || username,
    bio: row.bio || "",
    photo: publicObjectUrl("photos", row.photos?.[0]),
    blueTick: Boolean(row.blue_tick),
    founder: Boolean(row.is_founder),
    title: row.account_title ?? null,
  };
}

function listedAuthor(row: ProfileRow | undefined, id: string): LiveAuthor | null {
  const author = authorFrom(row, id);
  return author.username ? author : null;
}

async function peopleByIds(supabase: DB, ids: string[]): Promise<Map<string, ProfileRow>> {
  const unique = [...new Set(ids)].filter(Boolean);
  if (!unique.length) return new Map();
  const scoped = await supabase.rpc("profiles_for", { ids: unique });
  if (!scoped.error && scoped.data) {
    const map = new Map<string, ProfileRow>();
    for (const row of scoped.data as ProfileRow[]) map.set(row.id, row);
    return map;
  }
  const all = await profileMap(supabase);
  const map = new Map<string, ProfileRow>();
  for (const id of unique) {
    const row = all.get(id);
    if (row) map.set(id, row);
  }
  return map;
}

async function profileMap(supabase: DB): Promise<Map<string, ProfileRow>> {
  const { data, error } = await supabase.rpc("public_profiles");
  if (error) throw new Error(error.message);
  const map = new Map<string, ProfileRow>();
  for (const row of (data ?? []) as ProfileRow[]) map.set(row.id, row);
  return map;
}

type PostRow = {
  id: string;
  author_id: string;
  kind: LivePost["kind"];
  body: string;
  original_post_id: string | null;
  group_id: string | null;
  created_at: string;
};

async function hydratePosts(supabase: DB, rows: PostRow[], viewerId: string, people?: Map<string, ProfileRow>): Promise<LivePost[]> {
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const known = people ?? await peopleByIds(supabase, rows.map((row) => row.author_id));
  const groupIds = [...new Set(rows.map((row) => row.group_id).filter(Boolean))] as string[];
  const activity = await supabase.rpc("post_activity", { ids });
  if (!activity.error && activity.data) {
    const stats = new Map((activity.data as Array<{ post_id: string; likes: number; dislikes: number; comments: number; views: number; shares: number; liked: boolean; disliked: boolean; bookmarked: boolean }>).map((row) => [row.post_id, row]));
    const groups = groupIds.length
      ? await supabase.from("groups").select("id, slug, name").in("id", groupIds)
      : { data: [] as { id: string; slug: string; name: string }[] };
    const groupById = new Map((groups.data ?? []).map((group) => [group.id, group]));
    return rows.map((row) => {
      const group = row.group_id ? groupById.get(row.group_id) : undefined;
      const stat = stats.get(row.id);
      return {
        id: row.id,
        kind: row.kind,
        body: row.body,
        createdAt: row.created_at,
        author: authorFrom(known.get(row.author_id), row.author_id),
        originalId: row.original_post_id,
        groupSlug: group?.slug ?? null,
        groupName: group?.name ?? null,
        likes: stat?.likes ?? 0,
        dislikes: stat?.dislikes ?? 0,
        liked: Boolean(stat?.liked),
        disliked: Boolean(stat?.disliked),
        comments: stat?.comments ?? 0,
        views: stat?.views ?? 0,
        shares: stat?.shares ?? 0,
        bookmarked: Boolean(stat?.bookmarked),
      };
    });
  }
  const [likes, dislikes, comments, views, shares, bookmarks, groups] = await Promise.all([
    supabase.from("post_likes").select("post_id, user_id").in("post_id", ids),
    supabase.from("post_dislikes").select("post_id, user_id").in("post_id", ids),
    supabase.from("post_comments").select("post_id").in("post_id", ids),
    supabase.from("post_views").select("post_id").in("post_id", ids),
    supabase.from("post_shares").select("post_id").in("post_id", ids),
    supabase.from("bookmarks").select("post_id").eq("user_id", viewerId).in("post_id", ids),
    groupIds.length
      ? supabase.from("groups").select("id, slug, name").in("id", groupIds)
      : Promise.resolve({ data: [] as { id: string; slug: string; name: string }[] }),
  ]);
  const count = (list: { post_id: string }[] | null) => {
    const map = new Map<string, number>();
    for (const row of list ?? []) map.set(row.post_id, (map.get(row.post_id) ?? 0) + 1);
    return map;
  };
  const mine = (list: { post_id: string; user_id: string }[] | null) => new Set((list ?? []).filter((row) => row.user_id === viewerId).map((row) => row.post_id));
  const likeCount = count(likes.data);
  const dislikeCount = count(dislikes.data);
  const commentCount = count(comments.data);
  const viewCount = count(views.data);
  const shareCount = count(shares.data);
  const liked = mine(likes.data);
  const disliked = mine(dislikes.data);
  const saved = new Set((bookmarks.data ?? []).map((row: { post_id: string }) => row.post_id));
  const groupById = new Map((groups.data ?? []).map((group) => [group.id, group]));
  return rows.map((row) => {
    const group = row.group_id ? groupById.get(row.group_id) : undefined;
    return {
      id: row.id,
      kind: row.kind,
      body: row.body,
      createdAt: row.created_at,
      author: authorFrom(known.get(row.author_id), row.author_id),
      originalId: row.original_post_id,
      groupSlug: group?.slug ?? null,
      groupName: group?.name ?? null,
      likes: likeCount.get(row.id) ?? 0,
      dislikes: dislikeCount.get(row.id) ?? 0,
      liked: liked.has(row.id),
      disliked: disliked.has(row.id),
      comments: commentCount.get(row.id) ?? 0,
      views: viewCount.get(row.id) ?? 0,
      shares: shareCount.get(row.id) ?? 0,
      bookmarked: saved.has(row.id),
    };
  });
}

export async function loadFeed(supabase: DB, viewerId: string): Promise<{ posts: LivePost[]; ads: LiveAd[]; warning?: string }> {
  try {
    const { data, error } = await supabase
      .from("posts")
      .select("id, author_id, kind, body, original_post_id, group_id, created_at")
      .is("group_id", null)
      .order("created_at", { ascending: false })
      .limit(40);
    if (error) return { posts: [], ads: [], warning: error.message };
    const rows = (data ?? []) as PostRow[];
    const posts = await hydratePosts(supabase, rows, viewerId);
    const ads = await loadAds(supabase, viewerId);
    return { posts, ads };
  } catch (error) {
    return { posts: [], ads: [], warning: error instanceof Error ? error.message : "Could not load the feed." };
  }
}

export async function loadAds(supabase: DB, viewerId: string): Promise<LiveAd[]> {
  const { data, error } = await supabase
    .from("ad_campaigns")
    .select("id, body, cta, cta_url, advertiser:advertisers(username, name)")
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(8);
  if (error || !data) return [];
  const ids = data.map((row) => row.id as string);
  const { data: reactions } = ids.length
    ? await supabase.from("ad_reactions").select("campaign_id, user_id, reaction").in("campaign_id", ids).eq("reaction", "like")
    : { data: [] as { campaign_id: string; user_id: string; reaction: string }[] };
  return data.map((row) => {
    const advertiser = Array.isArray(row.advertiser) ? row.advertiser[0] : row.advertiser;
    const likes = (reactions ?? []).filter((item) => item.campaign_id === row.id);
    return {
      id: row.id as string,
      username: (advertiser as { username?: string } | null)?.username || "luckey",
      name: (advertiser as { name?: string } | null)?.name || "Luckey",
      copy: row.body as string,
      cta: (row.cta as string | null) || "Learn more",
      ctaUrl: (row.cta_url as string | null) || null,
      likes: likes.length,
      liked: likes.some((item) => item.user_id === viewerId),
    };
  });
}

export async function loadPost(supabase: DB, id: string, viewerId: string): Promise<{ post: LivePost | null; original: LivePost | null; comments: LiveComment[]; warning?: string }> {
  try {
    const people = await profileMap(supabase);
    const { data, error } = await supabase
      .from("posts")
      .select("id, author_id, kind, body, original_post_id, group_id, created_at")
      .eq("id", id)
      .maybeSingle();
    if (error) return { post: null, original: null, comments: [], warning: error.message };
    if (!data) return { post: null, original: null, comments: [] };
    const rows = [data as PostRow];
    if (data.original_post_id) {
      const original = await supabase
        .from("posts")
        .select("id, author_id, kind, body, original_post_id, group_id, created_at")
        .eq("id", data.original_post_id)
        .maybeSingle();
      if (original.data) rows.push(original.data as PostRow);
    }
    const posts = await hydratePosts(supabase, rows, viewerId, people);
    const { data: commentRows } = await supabase
      .from("post_comments")
      .select("id, post_id, parent_id, author_id, body, created_at")
      .eq("post_id", id)
      .order("created_at", { ascending: true });
    const commentIds = (commentRows ?? []).map((row) => row.id as string);
    const { data: reactions } = commentIds.length
      ? await supabase.from("comment_reactions").select("comment_id, user_id, reaction").in("comment_id", commentIds).eq("reaction", "like")
      : { data: [] as { comment_id: string; user_id: string }[] };
    const comments: LiveComment[] = (commentRows ?? []).map((row) => {
      const likes = (reactions ?? []).filter((item) => item.comment_id === row.id);
      return {
        id: row.id as string,
        postId: row.post_id as string,
        parentId: (row.parent_id as string | null) ?? null,
        body: row.body as string,
        createdAt: row.created_at as string,
        author: authorFrom(people.get(row.author_id as string), row.author_id as string),
        likes: likes.length,
        liked: likes.some((item) => item.user_id === viewerId),
      };
    });
    return {
      post: posts.find((item) => item.id === id) ?? null,
      original: data.original_post_id ? posts.find((item) => item.id === data.original_post_id) ?? null : null,
      comments,
    };
  } catch (error) {
    return { post: null, original: null, comments: [], warning: error instanceof Error ? error.message : "Could not load the post." };
  }
}

export async function loadProfileBundle(supabase: DB, username: string, viewerId: string) {
  const people = await profileMap(supabase);
  const person = [...people.values()].find((row) => (row.username || "").toLowerCase() === username.toLowerCase());
  if (!person) return null;
  const author = authorFrom(person, person.id);
  const [{ data: followerRows }, { data: followingRows }, { data: postRows }, { data: commentRows }, { data: likeRows }] = await Promise.all([
    supabase.from("follows").select("follower_id").eq("following_id", person.id),
    supabase.from("follows").select("following_id").eq("follower_id", person.id),
    supabase.from("posts").select("id, author_id, kind, body, original_post_id, group_id, created_at").eq("author_id", person.id).order("created_at", { ascending: false }).limit(30),
    supabase.from("post_comments").select("id, post_id, body, created_at").eq("author_id", person.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("post_likes").select("post_id").eq("user_id", person.id).limit(20),
  ]);
  const followers = (followerRows ?? []).flatMap((row) => {
    const author = listedAuthor(people.get(row.follower_id as string), row.follower_id as string);
    return author ? [author] : [];
  });
  const following = (followingRows ?? []).flatMap((row) => {
    const author = listedAuthor(people.get(row.following_id as string), row.following_id as string);
    return author ? [author] : [];
  });
  const posts = await hydratePosts(supabase, (postRows ?? []) as PostRow[], viewerId, people);
  const likedIds = (likeRows ?? []).map((row) => row.post_id as string);
  let liked: LivePost[] = [];
  if (likedIds.length) {
    const { data } = await supabase.from("posts").select("id, author_id, kind, body, original_post_id, group_id, created_at").in("id", likedIds);
    liked = await hydratePosts(supabase, (data ?? []) as PostRow[], viewerId, people);
  }
  return {
    author,
    followers,
    following,
    posts,
    replies: (commentRows ?? []).map((row) => ({ id: row.id as string, postId: row.post_id as string, body: row.body as string })),
    liked,
    viewerFollows: followers.some((item) => item.id === viewerId),
  };
}

export async function loadGroups(supabase: DB): Promise<LiveGroup[]> {
  const { data } = await supabase.from("groups").select("id, slug, name, about").eq("is_public", true).order("name");
  const ids = (data ?? []).map((row) => row.id as string);
  const { data: members } = ids.length
    ? await supabase.from("group_members").select("group_id").in("group_id", ids)
    : { data: [] as { group_id: string }[] };
  return (data ?? []).map((row) => ({
    id: row.id as string,
    slug: row.slug as string,
    name: row.name as string,
    about: (row.about as string | null) ?? null,
    memberCount: (members ?? []).filter((member) => member.group_id === row.id).length,
  }));
}

export async function loadGroup(supabase: DB, slug: string, viewerId: string) {
  const { data: group } = await supabase.from("groups").select("id, slug, name, about").eq("slug", slug).maybeSingle();
  if (!group) return null;
  const people = await profileMap(supabase);
  const { data: memberRows } = await supabase.from("group_members").select("user_id").eq("group_id", group.id);
  const { data: postRows } = await supabase
    .from("posts")
    .select("id, author_id, kind, body, original_post_id, group_id, created_at")
    .eq("group_id", group.id)
    .order("created_at", { ascending: false });
  return {
    group: {
      id: group.id as string,
      slug: group.slug as string,
      name: group.name as string,
      about: (group.about as string | null) ?? null,
      memberCount: memberRows?.length ?? 0,
    } satisfies LiveGroup,
    members: (memberRows ?? []).flatMap((row) => {
      const author = listedAuthor(people.get(row.user_id as string), row.user_id as string);
      return author ? [author] : [];
    }),
    posts: await hydratePosts(supabase, (postRows ?? []) as PostRow[], viewerId, people),
    joined: (memberRows ?? []).some((row) => row.user_id === viewerId),
  };
}

export async function searchDirectory(supabase: DB, query: string, viewerId: string) {
  const term = query.trim().slice(0, 80);
  if (term.length < 1) return { posts: [] as LivePost[], comments: [] as LiveComment[], people: [] as LiveAuthor[], groups: [] as LiveGroup[] };
  const pattern = `%${term.replace(/[%_\\]/g, "")}%`;
  const people = await profileMap(supabase);
  const matchedPeople = [...people.values()]
    .filter((row) => (row.username || "").toLowerCase().includes(term.toLowerCase()) || (row.display_name || "").toLowerCase().includes(term.toLowerCase()))
    .slice(0, 20)
    .flatMap((row) => {
      const author = listedAuthor(row, row.id);
      return author ? [author] : [];
    });
  const [{ data: postRows }, { data: commentRows }, { data: groupRows }] = await Promise.all([
    supabase.from("posts").select("id, author_id, kind, body, original_post_id, group_id, created_at").ilike("body", pattern).order("created_at", { ascending: false }).limit(20),
    supabase.from("post_comments").select("id, post_id, parent_id, author_id, body, created_at").ilike("body", pattern).order("created_at", { ascending: false }).limit(20),
    supabase.from("groups").select("id, slug, name, about").ilike("name", pattern).limit(20),
  ]);
  const comments: LiveComment[] = (commentRows ?? []).map((row) => ({
    id: row.id as string,
    postId: row.post_id as string,
    parentId: (row.parent_id as string | null) ?? null,
    body: row.body as string,
    createdAt: row.created_at as string,
    author: authorFrom(people.get(row.author_id as string), row.author_id as string),
    likes: 0,
    liked: false,
  }));
  return {
    posts: await hydratePosts(supabase, (postRows ?? []) as PostRow[], viewerId, people),
    comments,
    people: matchedPeople,
    groups: (groupRows ?? []).map((row) => ({
      id: row.id as string,
      slug: row.slug as string,
      name: row.name as string,
      about: (row.about as string | null) ?? null,
      memberCount: 0,
    })),
  };
}

export async function loadNotifications(supabase: DB, userId: string): Promise<LiveNotification[]> {
  const { data } = await supabase
    .from("notifications")
    .select("id, kind, title, body, href, status, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(80);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    kind: row.kind as LiveNotification["kind"],
    title: row.title as string,
    body: (row.body as string | null) ?? null,
    href: (row.href as string | null) ?? null,
    status: row.status as LiveNotification["status"],
    createdAt: row.created_at as string,
  }));
}

export async function unreadCount(supabase: DB, userId: string): Promise<number> {
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "unread");
  return count ?? 0;
}

export function normalizeTabs(value: string[] | null | undefined): NotificationTab[] {
  const known = new Set<string>(NOTIFICATION_TABS);
  const next = (value ?? []).filter((item): item is NotificationTab => known.has(item));
  for (const tab of NOTIFICATION_TABS) if (!next.includes(tab)) next.push(tab);
  return next.slice(0, 4);
}

export async function loadBookmarks(supabase: DB, viewerId: string): Promise<LivePost[]> {
  const people = await profileMap(supabase);
  const { data: marks } = await supabase.from("bookmarks").select("post_id").eq("user_id", viewerId).order("created_at", { ascending: false });
  const ids = (marks ?? []).map((row) => row.post_id as string);
  if (!ids.length) return [];
  const { data } = await supabase.from("posts").select("id, author_id, kind, body, original_post_id, group_id, created_at").in("id", ids);
  const posts = await hydratePosts(supabase, (data ?? []) as PostRow[], viewerId, people);
  return ids.map((id) => posts.find((post) => post.id === id)).filter((post): post is LivePost => Boolean(post));
}

export async function loadListings(supabase: DB): Promise<LiveListing[]> {
  const people = await profileMap(supabase);
  const { data } = await supabase
    .from("marketplace_listings")
    .select("id, seller_id, name, brand, description, price_ngn, photos, created_at")
    .eq("status", "active")
    .order("created_at", { ascending: false });
  return (data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    brand: row.brand as string,
    description: row.description as string,
    priceNgn: row.price_ngn === null ? null : Number(row.price_ngn),
    photos: ((row.photos as string[]) ?? []).map((path) => publicObjectUrl("marketplace", path) || path),
    seller: authorFrom(people.get(row.seller_id as string), row.seller_id as string),
    createdAt: row.created_at as string,
  }));
}

export async function loadFundraisers(supabase: DB, viewerId: string, staff: boolean): Promise<LiveFundraiser[]> {
  const people = await profileMap(supabase);
  const columns = "id, owner_id, title, plan, target_ngn, funded_ngn, status, reference_code, images, created_at";
  const plain = "id, owner_id, title, plan, target_ngn, funded_ngn, status, reference_code, created_at";
  let query = supabase.from("fundraisers").select(columns).order("created_at", { ascending: false });
  if (!staff) query = query.in("status", ["approved", "completed"]);
  const first = await query;
  let data = first.data;
  const error = first.error;
  if (error) {
    let again = supabase.from("fundraisers").select(plain).order("created_at", { ascending: false });
    if (!staff) again = again.in("status", ["approved", "completed"]);
    const fallback = await again;
    data = (fallback.data ?? []).map((row) => ({ ...row, images: [] as string[] }));
  }
  const ids = (data ?? []).map((row) => row.id as string);
  const { data: needs } = ids.length
    ? await supabase.from("fundraiser_needs").select("id, fundraiser_id, label, quantity, estimated_ngn, sort_order").in("fundraiser_id", ids)
    : { data: [] as { id: string; fundraiser_id: string; label: string; quantity: number; estimated_ngn: number | null; sort_order: number }[] };
  return (data ?? [])
    .filter((row) => staff || row.status === "approved" || row.status === "completed" || row.owner_id === viewerId)
    .map((row) => ({
      id: row.id as string,
      title: row.title as string,
      plan: row.plan as string,
      targetNgn: Number(row.target_ngn),
      fundedNgn: Number(row.funded_ngn),
      status: row.status as string,
      referenceCode: row.reference_code as string,
      owner: authorFrom(people.get(row.owner_id as string), row.owner_id as string),
      needs: (needs ?? [])
        .filter((need) => need.fundraiser_id === row.id)
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((need) => ({
          id: need.id,
          label: need.label,
          quantity: need.quantity,
          estimatedNgn: need.estimated_ngn === null ? null : Number(need.estimated_ngn),
        })),
      images: ((row.images as string[] | undefined) ?? []).map((path) => publicObjectUrl("fundraiser-images", path) || path),
      createdAt: row.created_at as string,
    }));
}

export async function loadFinance(supabase: DB) {
  const { data } = await supabase.from("platform_finance").select("bank_name, account_name, account_number, instructions").eq("id", 1).maybeSingle();
  return {
    bankName: (data?.bank_name as string) || "Luckey Finance",
    accountName: (data?.account_name as string) || "Luckey Sponsorship",
    accountNumber: (data?.account_number as string) || "0000000000",
    instructions: (data?.instructions as string) || "Use the campaign reference as the transfer description.",
  };
}
