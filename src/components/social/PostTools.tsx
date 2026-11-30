"use client";

import { useEffect, useState } from "react";
import { renderPostCard, shareImageFile, shareText } from "@/lib/share-image";

export function OverflowButton({ label = "Post options", onClick }: { label?: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} className="rounded-full px-2 py-1 text-lg leading-none text-ink/60" onClick={onClick}>
      …
    </button>
  );
}

export function PostOverflow({
  open,
  bookmarked,
  canDelete,
  onClose,
  onBookmark,
  onReport,
  onCopy,
  onDelete,
}: {
  open: boolean;
  bookmarked: boolean;
  canDelete: boolean;
  onClose: () => void;
  onBookmark: () => void;
  onReport: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3" onClick={onClose}>
      <div className="w-full max-w-md space-y-2 rounded-3xl bg-surface p-3" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="btn-ghost w-full" onClick={onBookmark}>{bookmarked ? "Remove bookmark" : "Save / Bookmark"}</button>
        <button type="button" className="btn-ghost w-full" onClick={onReport}>Report Post</button>
        <button type="button" className="btn-ghost w-full" onClick={onCopy}>Copy Link</button>
        {canDelete && <button type="button" className="btn-ghost w-full text-rose-200" onClick={onDelete}>Delete</button>}
        <button type="button" className="btn-ghost w-full" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

export function ShareChooser({
  open,
  body,
  url,
  displayName,
  username,
  founder,
  blueTick,
  avatarUrl,
  onClose,
  onDone,
}: {
  open: boolean;
  body: string;
  url: string;
  displayName: string;
  username: string;
  founder?: boolean;
  blueTick?: boolean;
  avatarUrl?: string | null;
  onClose: () => void;
  onDone: (message: string, mode: "text" | "image") => void;
}) {
  const [busy, setBusy] = useState(false);
  if (!open) return null;

  async function asText() {
    setBusy(true);
    try {
      const result = await shareText(body, url);
      onDone(result === "shared" ? "Share sheet opened." : "Post text and link copied.", "text");
    } catch {
      onDone("Could not share that post.", "text");
    } finally {
      setBusy(false);
    }
  }

  async function asImage() {
    setBusy(true);
    try {
      const blob = await renderPostCard({ displayName, username, body, founder, blueTick, avatarUrl });
      const result = await shareImageFile(blob, `${displayName} on Luckey\n${url}`);
      onDone(result === "shared" ? "Image ready in the share sheet." : "Image downloaded. Share it from your photos.", "image");
    } catch {
      onDone("Could not build the share image.", "image");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3" onClick={onClose}>
      <div className="w-full max-w-md space-y-2 rounded-3xl bg-surface p-4" onClick={(event) => event.stopPropagation()}>
        <p className="text-lg font-bold">Share</p>
        <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => void asText()}>Share as Text</button>
        <button type="button" className="btn-ghost w-full" disabled={busy} onClick={() => void asImage()}>Share as Image</button>
        <p className="text-xs leading-relaxed text-ink/50">The image includes the author, the post, and the Luckey wordmark so you do not have to crop a screenshot.</p>
        <button type="button" className="btn-ghost w-full" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

export function useLocalBookmarks() {
  const key = "luckey-bookmarks";
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(key) || "[]") as string[];
      if (Array.isArray(parsed)) setIds(parsed.filter((item) => typeof item === "string"));
    } catch {
      setIds([]);
    }
  }, []);
  function toggle(id: string) {
    setIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [id, ...current];
      window.localStorage.setItem(key, JSON.stringify(next));
      return next;
    });
  }
  return { ids, toggle };
}
