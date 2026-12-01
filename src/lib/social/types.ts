export type LiveAuthor = {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  photo: string | null;
  blueTick: boolean;
  founder: boolean;
  title?: string | null;
};

export type LivePost = {
  id: string;
  kind: "original" | "distribute" | "contribute";
  body: string;
  createdAt: string;
  author: LiveAuthor;
  originalId: string | null;
  groupSlug: string | null;
  groupName: string | null;
  likes: number;
  dislikes: number;
  liked: boolean;
  disliked: boolean;
  comments: number;
  views: number;
  shares: number;
  bookmarked: boolean;
};

export type LiveComment = {
  id: string;
  postId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  author: LiveAuthor;
  likes: number;
  liked: boolean;
};

export type LiveAd = {
  id: string;
  username: string;
  name: string;
  copy: string;
  cta: string;
  ctaUrl: string | null;
  likes: number;
  liked: boolean;
};

export type LiveNotification = {
  id: string;
  kind: "comment" | "like" | "reply" | "alert";
  title: string;
  body: string | null;
  href: string | null;
  status: "unread" | "seen" | "opened";
  createdAt: string;
};

export type LiveGroup = {
  id: string;
  slug: string;
  name: string;
  about: string | null;
  memberCount: number;
};

export type LiveListing = {
  id: string;
  name: string;
  brand: string;
  description: string;
  priceNgn: number | null;
  photos: string[];
  seller: LiveAuthor;
  createdAt: string;
};

export type LiveNeed = {
  id: string;
  label: string;
  quantity: number;
  estimatedNgn: number | null;
};

export type LiveFundraiser = {
  id: string;
  title: string;
  plan: string;
  targetNgn: number;
  fundedNgn: number;
  status: string;
  referenceCode: string;
  owner: LiveAuthor;
  needs: LiveNeed[];
  images?: string[];
  createdAt: string;
};

export const NOTIFICATION_TABS = ["comments", "likes", "replies", "alerts"] as const;
export type NotificationTab = (typeof NOTIFICATION_TABS)[number];

export const TAB_LABEL: Record<NotificationTab, string> = {
  comments: "Comments",
  likes: "Likes",
  replies: "Replies",
  alerts: "Alerts",
};

export const TAB_KIND: Record<NotificationTab, LiveNotification["kind"]> = {
  comments: "comment",
  likes: "like",
  replies: "reply",
  alerts: "alert",
};
