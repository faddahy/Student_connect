"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { naira } from "@/lib/format";
import type { LiveListing } from "@/lib/social/types";
import { createListing } from "@/app/actions/phase";

export function MarketplaceBoard({ listings, canSell }: { listings: LiveListing[]; canSell: boolean }) {
  return (
    <main className="px-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Marketplace</h1>
          <p className="text-sm text-ink/55">Goods from verified members.</p>
        </div>
        {canSell && <Link href="/marketplace/new" className="btn-primary px-3 py-2 text-sm">List an item</Link>}
      </div>
      {!canSell && (
        <p className="mt-3 rounded-2xl bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
          You can browse every listing. A blue tick and approved verification are required before you can post something for sale.
        </p>
      )}
      <div className="mt-4 space-y-3">
        {listings.length === 0 && <p className="card text-sm text-ink/50">No items for sale yet.</p>}
        {listings.map((item) => (
          <article key={item.id} className="card">
            <div className="grid grid-cols-3 gap-2">
              {item.photos.slice(0, 3).map((photo) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={photo} src={photo} alt="" className="aspect-square rounded-2xl object-cover" />
              ))}
            </div>
            <h2 className="mt-3 font-bold">{item.name}</h2>
            <p className="text-sm text-ink/60">{item.brand}{item.priceNgn !== null ? ` · ${naira(item.priceNgn)}` : ""}</p>
            <p className="mt-2 text-sm leading-relaxed">{item.description}</p>
            <Link href={`/messages?with=${item.seller.username}`} className="mt-3 inline-block text-sm font-semibold text-white">Message @{item.seller.username}</Link>
          </article>
        ))}
      </div>
    </main>
  );
}

export function ListingForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(undefined);
    try {
      const supabase = createClient();
      const added: string[] = [];
      for (const file of Array.from(files).slice(0, 5 - photos.length)) {
        const path = `${userId}/${crypto.randomUUID()}.webp`;
        const { error: uploadError } = await supabase.storage.from("marketplace").upload(path, file, { contentType: file.type || "image/webp" });
        if (uploadError) throw uploadError;
        added.push(path);
      }
      setPhotos((current) => [...current, ...added].slice(0, 5));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="px-4">
      <h1 className="text-2xl font-extrabold">List an item</h1>
      <p className="mt-1 text-sm text-ink/55">3 to 5 photos, from different angles.</p>
      <form
        className="mt-4 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void createListing({ name, brand, description, price, photos }).then((result) => {
            if ("error" in result && result.error) setError(result.error);
            else router.push("/marketplace");
          });
        }}
      >
        <label className="label" htmlFor="item-name">Item name</label>
        <input id="item-name" className="input" value={name} onChange={(event) => setName(event.target.value)} required />
        <label className="label" htmlFor="brand">Brand of item</label>
        <input id="brand" className="input" value={brand} onChange={(event) => setBrand(event.target.value)} required />
        <label className="label" htmlFor="description">Short description</label>
        <textarea id="description" className="input min-h-24" value={description} onChange={(event) => setDescription(event.target.value)} required />
        <label className="label" htmlFor="price">Price (optional)</label>
        <input id="price" className="input" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Leave blank to discuss" />
        <label className="label" htmlFor="photos">Photos ({photos.length}/5)</label>
        <input id="photos" className="input" type="file" accept="image/*" multiple onChange={(event) => void onFiles(event.target.files)} />
        <p className="text-xs text-ink/45">Buyers reach you from your profile. Keep faces and private details out of the photos.</p>
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <button className="btn-primary w-full" disabled={busy || photos.length < 3}>Publish listing</button>
      </form>
    </main>
  );
}
