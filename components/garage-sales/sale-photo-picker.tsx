"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { MAX_SALE_PHOTOS } from "@/lib/validation/garage-sale";

export type SalePhoto = { id: string; blob: Blob; url: string };

/** Shrinks a photo to at most 1600px on its long side, as WebP. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/webp", 0.82),
  );
}

/**
 * Up to 10 photos for a garage sale. The parent owns the list and appends the
 * blobs to the form data on submit; the file input itself has no name, so the
 * original full-size files are never sent.
 */
export function SalePhotoPicker({
  photos,
  onChange,
}: {
  photos: SalePhoto[];
  onChange: (next: SalePhoto[]) => void;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const urls = useRef(new Set<string>());

  useEffect(() => {
    const held = urls.current;
    return () => held.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const room = MAX_SALE_PHOTOS - photos.length;

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setNote(null);
    const picked = [...files].slice(0, room);
    const added: SalePhoto[] = [];
    for (const file of picked) {
      try {
        const blob = await shrink(file);
        const url = URL.createObjectURL(blob);
        urls.current.add(url);
        added.push({ id: `${Date.now()}-${added.length}-${file.name}`, blob, url });
      } catch {
        setNote(`Couldn't open ${file.name}. Try a JPG or PNG.`);
      }
    }
    if (files.length > room) setNote(`That's the limit: ${MAX_SALE_PHOTOS} photos per sale.`);
    onChange([...photos, ...added]);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  function remove(id: string) {
    const gone = photos.find((p) => p.id === id);
    if (gone) {
      URL.revokeObjectURL(gone.url);
      urls.current.delete(gone.url);
    }
    onChange(photos.filter((p) => p.id !== id));
  }

  return (
    <fieldset>
      <legend className="text-ink-strong text-sm font-medium">
        Photos <span className="text-ink-muted">(optional, up to {MAX_SALE_PHOTOS})</span>
      </legend>
      <p className="text-ink-muted mt-1 text-sm">
        Show your best items. Keep your house number and street signs out of the shot, since your
        address stays private until the time you choose.
      </p>

      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((photo, i) => (
          <li key={photo.id} className="relative aspect-square">
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
            <img
              src={photo.url}
              alt={`Photo ${i + 1}`}
              className="rounded-control border-line h-full w-full border object-cover"
            />
            {i === 0 ? (
              <span className="absolute bottom-1 left-1 rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-semibold text-white">
                Cover
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => remove(photo.id)}
              aria-label={`Remove photo ${i + 1}`}
              className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-black/65 text-white hover:bg-black/80"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </li>
        ))}
        {room > 0 ? (
          <li className="aspect-square">
            <label
              htmlFor={inputId}
              className="border-line-strong text-ink-muted hover:text-ink rounded-control flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 border border-dashed text-sm"
            >
              <ImagePlus aria-hidden="true" className="size-6" />
              {busy ? "Adding…" : photos.length ? "Add more" : "Add photos"}
            </label>
          </li>
        ) : null}
      </ul>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        disabled={busy || room === 0}
        onChange={(e) => void add(e.target.files)}
      />
      <p className="text-ink-muted mt-2 text-xs" aria-live="polite">
        {note ?? `${photos.length} of ${MAX_SALE_PHOTOS} added. The first one is the cover.`}
      </p>
    </fieldset>
  );
}
