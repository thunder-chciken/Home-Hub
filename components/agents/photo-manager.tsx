"use client";

import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from "lucide-react";
import { useRef, useState } from "react";

import { PhotoImage } from "@/components/agents/shared";
import { newKey, toWebp } from "@/lib/agent-proto/store";
import { MAX_PHOTOS, type ListingPhoto } from "@/lib/agent-proto/types";
import { cn } from "@/lib/utils";

/**
 * Photos (Council item I-05): drag in up to 40, put them in order, pick the
 * cover. Each one is shrunk to WebP in the browser before it is uploaded, so a
 * phone's 6 MB JPEG becomes ~400 KB and the town pages stay fast.
 * The first photo is the cover.
 */
export function PhotoManager({
  photos,
  onChange,
  error,
}: {
  photos: ListingPhoto[];
  onChange: (next: ListingPhoto[]) => void;
  error?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  async function add(files: FileList | File[]) {
    const room = MAX_PHOTOS - photos.length;
    const list = [...files].filter((f) => f.type.startsWith("image/")).slice(0, room);
    if (!list.length) return;
    const added: ListingPhoto[] = [];
    for (const [i, file] of list.entries()) {
      setBusy(`Preparing photo ${i + 1} of ${list.length}…`);
      try {
        const { blob, width, height } = await toWebp(file);
        added.push({ id: newKey(), path: null, url: "", blob, width, height });
      } catch {
        // An unreadable file (HEIC on some browsers) is skipped, not fatal.
      }
    }
    setBusy(null);
    onChange([...photos, ...added]);
  }

  const move = (from: number, to: number) => {
    if (to < 0 || to >= photos.length) return;
    const next = [...photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    onChange(next);
  };

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void add(e.dataTransfer.files);
        }}
        className={cn(
          "rounded-card flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed px-6 py-10 text-center transition-colors",
          over ? "border-accent bg-accent-soft" : "border-line-strong hover:bg-surface-sunken",
          error && "border-danger",
        )}
      >
        <ImagePlus aria-hidden="true" className="text-accent-text size-8" />
        <p className="text-ink-strong font-bold">
          {busy ?? "Drag photos here, or click to choose"}
        </p>
        <p className="text-ink-muted text-sm">
          Up to {MAX_PHOTOS} photos. Exterior first works best. {photos.length} added.
        </p>
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) void add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {error ? <p className="text-danger mt-2 text-sm">{error}</p> : null}

      {photos.length ? (
        <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo, i) => (
            <li key={photo.id} className="border-line rounded-control overflow-hidden border">
              <div className="relative">
                <PhotoImage
                  photo={photo}
                  alt={`Photo ${i + 1}`}
                  className="aspect-[4/3] w-full object-cover"
                />
                {i === 0 ? (
                  <span className="bg-highlight text-ink-strong absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-xs font-bold">
                    Cover
                  </span>
                ) : null}
              </div>
              <div className="flex items-center justify-between gap-1 p-1.5">
                <IconButton label="Move left" onClick={() => move(i, i - 1)} disabled={i === 0}>
                  <ArrowLeft />
                </IconButton>
                <IconButton label="Make cover" onClick={() => move(i, 0)} disabled={i === 0}>
                  <Star />
                </IconButton>
                <IconButton
                  label="Move right"
                  onClick={() => move(i, i + 1)}
                  disabled={i === photos.length - 1}
                >
                  <ArrowRight />
                </IconButton>
                <IconButton
                  label="Remove photo"
                  onClick={() => onChange(photos.filter((p) => p.id !== photo.id))}
                >
                  <Trash2 />
                </IconButton>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

function IconButton({
  label,
  children,
  ...props
}: { label: string; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="text-ink-muted hover:bg-surface-sunken hover:text-ink-strong rounded-control grid size-9 place-items-center disabled:opacity-30 [&_svg]:size-4"
      {...props}
    >
      {children}
    </button>
  );
}
