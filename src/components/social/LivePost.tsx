"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/social/ActionBar";
import { AuthorBlock } from "@/components/social/LiveFeed";
import { FounderBadge } from "@/components/social/FounderBadge";
import { OverflowButton, PostOverflow, ShareChooser } from "@/components/social/PostTools";
import { RepostSheet } from "@/components/social/RepostSheet";
import { netScore, repostPermissions } from "@/lib/engine";
import type { LiveComment, LivePost } from "@/lib/social/types";
import { addPostComment, deletePost, recordShare, repostPost, toggleBookmark, togglePostDislike, togglePostLike } from "@/app/actions/phase";
import { reportContent } from "@/app/actions/social";

export function LivePost({
  viewerId,
  post,
  original,
  comments,
}: {
  viewerId: string;
  post: LivePost;
  original: LivePost | null;
  comments: LiveComment[];
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<string>();
  const [menu, setMenu] = useState(false);
  const [share, setShare] = useState(false);
  const [repost, setRepost] = useState(false);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const engaged = post.kind === "distribute" && original ? original : post;
  const perms = repostPermissions(engaged.kind);
  const hours = Math.max(0, (Date.now() - new Date(post.createdAt).getTime()) / 36e5);
  const roots = comments.filter((comment) => !comment.parentId);

  return (
    <main className="px-4">
      <Link href="/feed" className="text-sm font-semibold text-brand-200">Feed</Link>
      <article className="card mt-3">
        <div className="flex justify-end"><OverflowButton onClick={() => setMenu(true)} /></div>
        {post.kind === "distribute" && <p className="mb-3 text-sm text-ink/60">@{post.author.username} reposted</p>}
        {post.kind !== "distribute" && <AuthorBlock author={post.author} hours={hours} kind={post.kind} />}
        {post.kind !== "distribute" && <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{post.body}</p>}
        {original && post.kind !== "original" && (
          <Link href={`/post/${original.id}`} className="mt-3 block rounded-2xl bg-navy/70 p-3 ring-1 ring-white/10">
            <AuthorBlock author={original.author} hours={0} compact />
            <p className="mt-2 text-sm">{original.body}</p>
          </Link>
        )}
        <ActionBar
          views={engaged.views}
          net={netScore(engaged.likes, engaged.dislikes)}
          liked={engaged.liked}
          disliked={engaged.disliked}
          comments={roots.length}
          shares={engaged.shares}
          commentHref="#comments"
          showRepost={perms.distribute || perms.contribute}
          onLike={() => void togglePostLike(engaged.id, !engaged.liked).then(() => router.refresh())}
          onDislike={() => void togglePostDislike(engaged.id, !engaged.disliked).then(() => router.refresh())}
          onShare={() => setShare(true)}
          onRepost={() => setRepost(true)}
        />
      </article>
      {notice && <p className="mt-3 text-sm text-ink/70">{notice}</p>}
      <section id="comments" className="mt-4 space-y-3">
        <h2 className="text-sm font-bold">Comments</h2>
        {roots.length === 0 && <p className="text-sm text-ink/50">No comments yet.</p>}
        {roots.map((comment) => (
          <div key={comment.id}>
            <CommentRow comment={comment} onReply={() => setReplyTo(comment.id)} />
            <div className="ml-6 mt-2 space-y-2 border-l border-white/10 pl-3">
              {comments.filter((item) => item.parentId === comment.id).map((reply) => (
                <CommentRow key={reply.id} comment={reply} onReply={() => setReplyTo(comment.id)} />
              ))}
            </div>
          </div>
        ))}
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void addPostComment(post.id, draft, replyTo || undefined).then((result) => {
              if ("error" in result && result.error) setNotice(result.error);
              else {
                setDraft("");
                setReplyTo(null);
                router.refresh();
              }
            });
          }}
        >
          <input className="input py-2" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={replyTo ? "Write a reply" : "Comment on this post"} />
          <button className="btn-primary px-3 py-2 text-sm" type="submit">Send</button>
        </form>
      </section>
      <PostOverflow
        open={menu}
        bookmarked={engaged.bookmarked}
        canDelete={post.author.id === viewerId}
        onClose={() => setMenu(false)}
        onBookmark={() => {
          void toggleBookmark(engaged.id, !engaged.bookmarked).then(() => router.refresh());
          setMenu(false);
        }}
        onReport={() => {
          void reportContent({ targetType: "post", targetId: engaged.id, reason: "other", details: "" });
          setNotice("Report sent to Admin.");
          setMenu(false);
        }}
        onCopy={() => {
          void navigator.clipboard.writeText(`${window.location.origin}/post/${engaged.id}`);
          setNotice("Link copied.");
          setMenu(false);
        }}
        onDelete={() => {
          void deletePost(post.id).then(() => router.push("/feed"));
        }}
      />
      <ShareChooser
        open={share}
        body={engaged.body}
        url={`${typeof window === "undefined" ? "" : window.location.origin}/post/${engaged.id}`}
        displayName={engaged.author.displayName}
        username={engaged.author.username}
        founder={engaged.author.founder}
        blueTick={engaged.author.blueTick}
        avatarUrl={engaged.author.photo}
        onClose={() => setShare(false)}
        onDone={(message, mode) => {
          void recordShare(engaged.id, mode);
          setNotice(message);
          setShare(false);
        }}
      />
      <RepostSheet
        open={repost}
        onClose={() => setRepost(false)}
        onConfirm={(mode, quote) => {
          void repostPost(engaged.id, mode, quote).then((result) => setNotice("error" in result && result.error ? result.error : "Reposted."));
          setRepost(false);
          router.refresh();
        }}
      />
    </main>
  );
}

function CommentRow({ comment, onReply }: { comment: LiveComment; onReply: () => void }) {
  return (
    <article className="text-sm">
      <p className="flex flex-wrap items-center gap-1.5">
        <Link href={`/u/${comment.author.username}`} className="font-semibold">@{comment.author.username}</Link>
        {comment.author.founder && <FounderBadge />}
        {comment.author.blueTick && <span className="text-[10px] font-semibold uppercase text-sky-300">Verified</span>}
      </p>
      <p className="text-ink/80">{comment.body}</p>
      <button type="button" className="mt-1 text-xs text-ink/50" onClick={onReply}>Reply</button>
    </article>
  );
}
