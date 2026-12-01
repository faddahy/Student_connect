"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/social/ActionBar";
import { AccountTitle, FounderBadge } from "@/components/social/FounderBadge";
import { MentionBox } from "@/components/social/MentionBox";
import { OverflowButton, PostOverflow, ShareChooser } from "@/components/social/PostTools";
import { RepostSheet } from "@/components/social/RepostSheet";
import { hoursAgoLabel } from "@/lib/format";
import { insertInlineAds, netScore, repostPermissions } from "@/lib/engine";
import type { LiveAd, LivePost } from "@/lib/social/types";
import {
  deletePost,
  publishPost,
  reactToAd,
  recordPostView,
  recordShare,
  repostAd,
  repostPost,
  toggleBookmark,
  togglePostDislike,
  togglePostLike,
} from "@/app/actions/phase";
import { reportContent } from "@/app/actions/social";

export function LiveFeed({
  viewerId,
  posts,
  ads,
  warning,
  savedOnly = false,
}: {
  viewerId: string;
  posts: LivePost[];
  ads: LiveAd[];
  warning?: string;
  savedOnly?: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState<string>();
  const [menu, setMenu] = useState<LivePost | null>(null);
  const [share, setShare] = useState<LivePost | null>(null);
  const [repost, setRepost] = useState<LivePost | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);
  const [reason, setReason] = useState("Spam");
  const [details, setDetails] = useState("");
  const [cachedPosts, setCachedPosts] = useState<LivePost[] | null>(null);
  const visiblePosts = posts.length ? posts : cachedPosts ?? posts;
  const slots = useMemo(() => insertInlineAds(visiblePosts, 10, "post"), [visiblePosts]);

  useEffect(() => {
    try {
      if (posts.length) {
        localStorage.setItem("luckey-last-feed", JSON.stringify(posts.slice(0, 20)));
        return;
      }
      if (!warning) return;
      const raw = localStorage.getItem("luckey-last-feed");
      if (raw) setCachedPosts(JSON.parse(raw) as LivePost[]);
    } catch {
      // Private mode or a full disk. The page still renders what the server sent.
    }
  }, [posts, warning]);

  return (
    <main className="px-4">
      {warning && <p className="mb-3 rounded-2xl bg-amber-400/10 px-3 py-2 text-sm text-amber-100">{warning}{!posts.length && cachedPosts?.length ? " Showing the last feed saved on this device." : ""}</p>}
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{savedOnly ? "Saved" : "Feed"}</h1>
          <p className="text-sm text-ink/55">{savedOnly ? "Posts you bookmarked." : "Posts from real members. You follow the founder."}</p>
        </div>
        {!savedOnly && <Link href="/groups" className="text-sm font-semibold text-brand-200">Groups</Link>}
      </div>
      {!savedOnly && (
        <form
          className="card mb-4"
          onSubmit={(event) => {
            event.preventDefault();
            void publishPost(draft).then((result) => {
              if ("error" in result && result.error) setNotice(result.error);
              else {
                setDraft("");
                setNotice("Posted.");
                router.refresh();
              }
            });
          }}
        >
          <label className="label" htmlFor="composer">New post</label>
          <MentionBox id="composer" value={draft} onChange={setDraft} placeholder="Write something. Type @ to tag someone you follow." />
          <div className="mt-3 flex justify-end">
            <button className="btn-primary px-4 py-2 text-sm" disabled={!draft.trim()}>Post</button>
          </div>
        </form>
      )}
      {notice && <p className="mb-3 rounded-2xl bg-white/5 px-3 py-2 text-sm">{notice}</p>}
      {visiblePosts.length === 0 && (
        <section className="card text-center">
          <h2 className="text-lg font-bold">{savedOnly ? "Nothing saved yet" : "No posts yet"}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/60">
            {savedOnly ? "Use the … menu on a post and choose Save / Bookmark." : "The feed is empty. Write the first post above — nothing here is seeded."}
          </p>
        </section>
      )}
      <div className="space-y-3">
        {slots.map((slot, index) => {
          if (slot.type === "ad") {
            const ad = ads[Math.floor(slot.after / 10 - 1) % Math.max(ads.length, 1)];
            return ad ? <LiveAdCard key={`ad-${index}`} ad={ad} onNotice={setNotice} /> : null;
          }
          const original = slot.item.originalId ? posts.find((item) => item.id === slot.item.originalId) : undefined;
          return (
            <LiveCard
              key={slot.item.id}
              post={slot.item}
              original={original}
              viewerId={viewerId}
              onMenu={setMenu}
              onShare={setShare}
              onRepost={setRepost}
              onNotice={setNotice}
            />
          );
        })}
      </div>
      <PostOverflow
        open={Boolean(menu)}
        bookmarked={Boolean(menu?.bookmarked)}
        canDelete={Boolean(menu && menu.author.id === viewerId)}
        onClose={() => setMenu(null)}
        onBookmark={() => {
          if (!menu) return;
          void toggleBookmark(menu.id, !menu.bookmarked).then(() => router.refresh());
          setMenu(null);
        }}
        onReport={() => {
          if (menu) setReportId(menu.id);
          setMenu(null);
        }}
        onCopy={() => {
          if (!menu) return;
          void navigator.clipboard.writeText(`${window.location.origin}/post/${menu.id}`);
          setNotice("Link copied.");
          setMenu(null);
        }}
        onDelete={() => {
          if (!menu) return;
          void deletePost(menu.id).then((result) => {
            setNotice("error" in result && result.error ? result.error : "Post deleted.");
            router.refresh();
          });
          setMenu(null);
        }}
      />
      <ShareChooser
        open={Boolean(share)}
        body={share?.body || ""}
        url={share ? `${typeof window === "undefined" ? "" : window.location.origin}/post/${share.id}` : ""}
        displayName={share?.author.displayName || ""}
        username={share?.author.username || ""}
        founder={share?.author.founder}
        blueTick={share?.author.blueTick}
        avatarUrl={share?.author.photo}
        onClose={() => setShare(null)}
        onDone={(message, mode) => {
          if (share) void recordShare(share.id, mode);
          setNotice(message);
          setShare(null);
          router.refresh();
        }}
      />
      <RepostSheet
        open={Boolean(repost)}
        onClose={() => setRepost(null)}
        onConfirm={(mode, quote) => {
          if (!repost) return;
          void repostPost(repost.id, mode, quote).then((result) => {
            setNotice("error" in result && result.error ? result.error : "Reposted.");
            router.refresh();
          });
          setRepost(null);
        }}
      />
      {reportId && (
        <ReportBox
          onClose={() => setReportId(null)}
          reason={reason}
          details={details}
          setReason={setReason}
          setDetails={setDetails}
          onSubmit={() => {
            void reportContent({ targetType: "post", targetId: reportId, reason, details }).then(() => {
              setNotice("Report sent to Admin.");
              setReportId(null);
            });
          }}
        />
      )}
    </main>
  );
}

function LiveCard({
  post,
  original,
  viewerId,
  onMenu,
  onShare,
  onRepost,
  onNotice,
}: {
  post: LivePost;
  original?: LivePost;
  viewerId: string;
  onMenu: (post: LivePost) => void;
  onShare: (post: LivePost) => void;
  onRepost: (post: LivePost) => void;
  onNotice: (message: string) => void;
}) {
  const router = useRouter();
  const ref = useRef<HTMLElement>(null);
  const engaged = post.kind === "distribute" && original ? original : post;
  const perms = repostPermissions(engaged.kind);
  const hours = Math.max(0, (Date.now() - new Date(post.createdAt).getTime()) / 36e5);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void recordPostView(post.id);
    }, { threshold: 0.6 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [post.id]);

  return (
    <article ref={ref} className="card" data-testid={post.kind === "original" ? "original-post" : post.kind === "distribute" ? "distribute-post" : "contribute-post"}>
      <div className="mb-2 flex justify-end">
        <OverflowButton onClick={() => onMenu(engaged)} />
      </div>
      {post.kind === "distribute" && <p className="mb-3 text-sm text-ink/60"><span className="font-semibold text-ink">@{post.author.username} reposted</span></p>}
      {post.kind !== "distribute" && <AuthorBlock author={post.author} hours={hours} group={post.groupSlug} groupName={post.groupName} kind={post.kind} />}
      {post.kind !== "distribute" && <Link href={`/post/${post.id}`} className="block whitespace-pre-wrap text-[15px] leading-relaxed">{post.body}</Link>}
      {original && post.kind !== "original" && (
        <Link href={`/post/${original.id}`} className="mt-3 block rounded-2xl bg-navy/70 p-3 ring-1 ring-white/10">
          <AuthorBlock author={original.author} hours={0} kind={original.kind} compact />
          <p className="mt-2 text-sm text-ink/80">{original.body}</p>
        </Link>
      )}
      <ActionBar
        views={engaged.views}
        net={netScore(engaged.likes, engaged.dislikes)}
        liked={engaged.liked}
        disliked={engaged.disliked}
        comments={engaged.comments}
        shares={engaged.shares}
        commentHref={`/post/${engaged.id}`}
        showRepost={perms.distribute || perms.contribute}
        onLike={() => void togglePostLike(engaged.id, !engaged.liked).then(() => router.refresh())}
        onDislike={() => {
          void togglePostDislike(engaged.id, !engaged.disliked).then(() => router.refresh());
          onNotice("Dislike lowers the score and closes distribution for you on this post.");
        }}
        onShare={() => onShare(engaged)}
        onRepost={() => onRepost(engaged)}
      />
      <p className="sr-only">{viewerId}</p>
    </article>
  );
}

export function AuthorBlock({
  author,
  hours,
  group,
  groupName,
  kind,
  compact = false,
}: {
  author: LivePost["author"];
  hours: number;
  group?: string | null;
  groupName?: string | null;
  kind?: string;
  compact?: boolean;
}) {
  return (
    <div className={`flex items-center gap-3 ${compact ? "" : "mb-3"}`}>
      <Link href={author.username ? `/u/${author.username}` : "/feed"}>
        {author.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={author.photo} alt="" loading="lazy" decoding="async" className={compact ? "h-8 w-8 rounded-full object-cover" : "h-10 w-10 rounded-full object-cover"} />
        ) : (
          <span className={`grid place-items-center rounded-full bg-brand-500 font-bold ${compact ? "h-8 w-8 text-xs" : "h-10 w-10"}`}>{author.displayName.slice(0, 1)}</span>
        )}
      </Link>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5 font-bold">
          {author.username ? <Link href={`/u/${author.username}`}>@{author.username}</Link> : <span>Unavailable</span>}
          {author.founder && <FounderBadge />}
          <AccountTitle title={author.title} />
          {author.blueTick && <span className="text-sky-400" aria-label="Blue tick">●</span>}
          {kind === "contribute" && <span className="text-[10px] uppercase tracking-wider text-brand-200">Quote</span>}
        </p>
        {!compact && (
          <p className="text-xs text-ink/45">
            {hoursAgoLabel(Math.floor(hours))}
            {group && <> · <Link href={`/groups/${group}`} className="underline">{groupName || group}</Link></>}
          </p>
        )}
      </div>
    </div>
  );
}

function LiveAdCard({ ad, onNotice }: { ad: LiveAd; onNotice: (message: string) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <article className="card" data-testid="mimic-ad">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink/45">Sponsored · @{ad.username}</p>
      <p className="mt-2 font-bold">{ad.name}</p>
      <p className="mt-2 text-[15px] leading-relaxed">{ad.copy}</p>
      <ActionBar
        views={0}
        net={ad.likes}
        liked={ad.liked}
        disliked={false}
        comments={0}
        shares={0}
        showViews={false}
        showDislike={false}
        showComment={false}
        onLike={() => void reactToAd(ad.id, !ad.liked).then(() => router.refresh())}
        onShare={() => {
          const url = ad.ctaUrl || window.location.origin;
          void navigator.clipboard.writeText(url);
          onNotice("Ad link copied. The ad stays in this slot.");
        }}
        onRepost={() => setOpen(true)}
      />
      {ad.ctaUrl ? <a className="mt-2 inline-block text-sm font-semibold text-brand-200" href={ad.ctaUrl}>{ad.cta}</a> : <p className="mt-2 text-sm font-semibold text-brand-200">{ad.cta}</p>}
      <RepostSheet
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={(mode, quote) => {
          void repostAd(ad.id, mode, quote).then((result) => onNotice("error" in result && result.error ? result.error : "Posted. This ad stays in its slot."));
          setOpen(false);
        }}
      />
    </article>
  );
}

function ReportBox({
  onClose,
  reason,
  details,
  setReason,
  setDetails,
  onSubmit,
}: {
  onClose: () => void;
  reason: string;
  details: string;
  setReason: (value: string) => void;
  setDetails: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3" onClick={onClose}>
      <form className="w-full max-w-md space-y-3 rounded-3xl bg-surface p-5" onClick={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
        <p className="text-lg font-bold">Report this post</p>
        <select className="input" value={reason} onChange={(event) => setReason(event.target.value)}>
          {["Spam", "Harassment", "Scam", "Other"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <textarea className="input min-h-20" value={details} onChange={(event) => setDetails(event.target.value)} placeholder="What happened?" maxLength={1000} />
        <button className="btn-primary w-full" type="submit">Send to Admin</button>
      </form>
    </div>
  );
}
