"use client";

import { useState } from "react";
import Link from "next/link";
import { SECRET_CREATORS, avatarUri, personByUsername } from "@/lib/demo/data";
import { canEnterSecretZone, canViewSecretCreator, secretZoneSplit } from "@/lib/engine";
import { naira } from "@/lib/format";
import { TEASER_RULE, TEASER_VIDEO_MAX_BYTES, TEASER_VIDEO_MAX_SECONDS, validateTeasers } from "@/lib/teasers";
import { saveCreatorTeasers } from "@/app/actions/phase";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/config";
import imageCompression from "browser-image-compression";

export function SecretRoom({ focus, blueTick = false, username = "you" }: { focus?: string; blueTick?: boolean; username?: string }) {
  const [adult, setAdult] = useState(false);
  const [tab, setTab] = useState<"viewer" | "creator">("viewer");
  const [subscribed, setSubscribed] = useState<string[]>([]);
  const [mine, setMine] = useState<Array<{ id: string; caption: string }>>([]);
  const [caption, setCaption] = useState("");
  const [slots, setSlots] = useState<Array<File | null>>([null, null, null, null]);
  const [clip, setClip] = useState<File | null>(null);
  const [clipSeconds, setClipSeconds] = useState<number | null>(null);
  const [attested, setAttested] = useState(false);
  const [teaserError, setTeaserError] = useState<string>();
  const [teaserNote, setTeaserNote] = useState<string>();
  const creators = focus ? SECRET_CREATORS.filter((creator) => creator.username === focus) : SECRET_CREATORS;
  const split = secretZoneSplit(1);
  const premium = canEnterSecretZone(blueTick);

  if (!adult) {
    return (
      <main className="px-4" data-testid="secret-gate">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink/45">18+</p>
        <h1 className="mt-2 text-3xl font-black">Secret Zone</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink/70">
          Verified creators post short videos here. This room does not load third-party ad scripts.
        </p>
        <button type="button" className="btn-primary mt-6 w-full" onClick={() => setAdult(true)}>I am 18 or older</button>
        <Link href="/feed" className="btn-ghost mt-2 w-full">Leave</Link>
      </main>
    );
  }

  if (!premium) {
    return (
      <main className="px-4" data-testid="secret-premium-gate">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink/45">18+</p>
        <h1 className="mt-2 text-3xl font-black">Only premium users allowed — Sub for premium today</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink/70">
          The 18+ zone needs an active premium account, then {naira(1000)} a month for each creator you want to watch.
        </p>
        <Link href="/verify" className="btn-primary mt-6 w-full">Sub for premium today</Link>
        <Link href="/feed" className="btn-ghost mt-2 w-full">Back to feed</Link>
      </main>
    );
  }

  return (
    <main className="px-4" data-testid="secret-room">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink/45">Ad-free · 18+</p>
      <h1 className="mt-1 text-2xl font-extrabold">{focus ? `@${focus}` : "Secret Zone"}</h1>
      <p className="mt-1 text-sm text-ink/55">
        {naira(split.gross)} / month per creator. Month-end settlement is {naira(split.creator)} to the creator and {naira(split.faddahy)} to Luckey.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className={`chip ${tab === "creator" ? "chip-on" : ""}`} onClick={() => setTab("creator")}>Creator</button>
        <button type="button" className={`chip ${tab === "viewer" ? "chip-on" : ""}`} onClick={() => setTab("viewer")}>Viewer</button>
      </div>

      {tab === "creator" ? (
        <section className="card mt-4" data-testid="secret-creator">
          <h2 className="font-bold">Teasers</h2>
          <p className="mt-1 text-sm text-ink/60">Four image slots and one short video. These are the preview people see before they subscribe. Subscribers pay {naira(1000)} / month for the rest.</p>
          <p className="mt-2 text-sm text-amber-100">{TEASER_RULE}</p>
          <label className="mt-3 block text-sm">
            Caption
            <input className="input mt-1" value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Caption for the teaser" />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {slots.map((file, index) => (
              <label key={index} className="rounded-2xl bg-navy px-3 py-3 text-xs">
                Image {index + 1}
                <input
                  className="mt-1 block w-full"
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const next = event.target.files?.[0] ?? null;
                    setSlots((current) => current.map((item, itemIndex) => itemIndex === index ? next : item));
                  }}
                />
                {file && <span className="mt-1 block text-ink/50">{file.name}</span>}
              </label>
            ))}
          </div>
          <label className="mt-3 block text-sm">
            Short video, 20 seconds max
            <input
              className="mt-1 block w-full text-sm"
              type="file"
              accept="video/mp4,video/webm"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setClip(file);
                setClipSeconds(null);
                if (!file) return;
                const url = URL.createObjectURL(file);
                const video = document.createElement("video");
                video.preload = "metadata";
                video.onloadedmetadata = () => {
                  setClipSeconds(video.duration);
                  URL.revokeObjectURL(url);
                };
                video.src = url;
              }}
            />
          </label>
          <label className="mt-3 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={attested} onChange={(event) => setAttested(event.target.checked)} />
            <span>{TEASER_RULE}</span>
          </label>
          <button
            type="button"
            className="btn-primary mt-3 w-full"
            onClick={() => {
              void (async () => {
                const images = slots.filter((file): file is File => Boolean(file));
                const check = validateTeasers({
                  images: images.length,
                  videos: clip ? 1 : 0,
                  attested,
                  videoSeconds: clipSeconds,
                  videoBytes: clip?.size ?? null,
                });
                if (!check.ok) {
                  setTeaserError(check.error);
                  setTeaserNote(undefined);
                  return;
                }
                if (clip && clip.size > TEASER_VIDEO_MAX_BYTES) {
                  setTeaserError("The teaser video must be 8 MB or smaller.");
                  return;
                }
                if (clipSeconds !== null && clipSeconds > TEASER_VIDEO_MAX_SECONDS) {
                  setTeaserError("The teaser video must be 20 seconds or shorter.");
                  return;
                }
                if (!isSupabaseConfigured()) {
                  setMine((current) => [{ id: `mine-${Date.now()}`, caption: caption.trim() || `${images.length} images${clip ? " + video" : ""}` }, ...current]);
                  setTeaserError(undefined);
                  setTeaserNote("Saved on this device. Connect Supabase to store the files.");
                  return;
                }
                const supabase = createClient();
                const { data: userData } = await supabase.auth.getUser();
                if (!userData.user) {
                  setTeaserError("Sign in again before uploading.");
                  return;
                }
                const paths: string[] = [];
                for (const file of images) {
                  const compressed = await imageCompression(file, { maxSizeMB: 0.4, maxWidthOrHeight: 1280, useWebWorker: true, fileType: "image/webp" });
                  const path = `${userData.user.id}/${crypto.randomUUID()}.webp`;
                  const { error: uploadError } = await supabase.storage.from("teasers").upload(path, compressed, { contentType: "image/webp" });
                  if (uploadError) {
                    setTeaserError(uploadError.message);
                    return;
                  }
                  paths.push(path);
                }
                let videoPath: string | null = null;
                if (clip) {
                  videoPath = `${userData.user.id}/${crypto.randomUUID()}.mp4`;
                  const { error: uploadError } = await supabase.storage.from("teasers").upload(videoPath, clip, { contentType: clip.type || "video/mp4" });
                  if (uploadError) {
                    setTeaserError(uploadError.message);
                    return;
                  }
                }
                const saved = await saveCreatorTeasers({ images: paths, videoPath, attested: true, videoSeconds: clipSeconds });
                if ("error" in saved && saved.error) {
                  setTeaserError(saved.error);
                  return;
                }
                setMine((current) => [{ id: `mine-${Date.now()}`, caption: caption.trim() || "Teaser saved" }, ...current]);
                setTeaserError(undefined);
                setTeaserNote("Teaser saved. It stays a preview. Nude uploads are not accepted.");
              })();
            }}
          >
            Save teaser
          </button>
          {teaserError && <p className="mt-2 text-sm text-rose-300">{teaserError}</p>}
          {teaserNote && <p className="mt-2 text-sm text-emerald-300">{teaserNote}</p>}
          <ul className="mt-4 space-y-2 text-sm">
            {mine.length === 0 && <li className="text-ink/50">Nothing posted yet, @{username}.</li>}
            {mine.map((item) => <li key={item.id} className="rounded-2xl bg-navy/70 px-3 py-2">{item.caption}</li>)}
          </ul>
        </section>
      ) : (
        <div className="mt-4 space-y-4">
          {creators.length === 0 && <p className="card text-sm text-ink/50">No teasers yet.</p>}
          {creators.map((creator) => {
            const person = personByUsername(creator.username) ?? personByUsername("zara");
            const own = creator.username === username;
            const on = subscribed.includes(creator.username);
            const unlocked = canViewSecretCreator({ viewerIsPremium: true, isOwnChannel: own, subscribed: on });
            return (
              <article key={creator.username} className="card">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={avatarUri(person?.displayName || creator.username, person?.color || "#9d174d")} alt="" className="h-12 w-12 rounded-full" />
                  <div>
                    <p className="font-bold">@{creator.username}</p>
                    <p className="text-sm text-ink/55">{creator.title} · {creator.subscribers} subscribers</p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-ink/70">{creator.about}</p>
                {unlocked ? (
                  <div className="mt-3 overflow-hidden rounded-2xl bg-black">
                    <video data-testid="secret-player" className="aspect-[9/16] max-h-80 w-full bg-[#120814] object-cover" controls playsInline poster={avatarUri(person?.displayName || creator.username, person?.color || "#9d174d")} />
                    <p className="px-3 py-2 text-xs text-ink/50">Subscribed. Playback stays inside this ad-free room.</p>
                  </div>
                ) : (
                  <p className="mt-3 rounded-2xl bg-navy/70 px-3 py-4 text-sm text-ink/70">Subscribe for {naira(1000)} / month to watch @{creator.username}.</p>
                )}
                {!own && (
                  <button
                    type="button"
                    className="btn-primary mt-3 w-full"
                    onClick={() => setSubscribed((current) => current.includes(creator.username) ? current : [...current, creator.username])}
                  >
                    {on ? `Subscribed · ${naira(1000)} this month` : `Subscribe · ${naira(1000)} / month`}
                  </button>
                )}
                {!focus && <Link href={`/secret/${creator.username}`} className="mt-2 inline-block text-sm font-semibold text-brand-200">Open creator room</Link>}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
