"use client";

import { useEffect, useState, type ReactNode, type TextareaHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/** An object URL for a Blob, revoked when the blob changes or the component goes. */
export function useBlobUrl(blob: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const next = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URLs only exist in the browser
    setUrl(next);
    return () => {
      URL.revokeObjectURL(next);
      setUrl(null);
    };
  }, [blob]);
  return blob ? url : null;
}

/**
 * A listing photo or headshot: a saved one by URL, or a fresh one by Blob
 * before it is uploaded. Plain <img>: blob: URLs can't go through next/image.
 */
export function BlobImage({
  blob,
  src,
  alt,
  className,
}: {
  blob?: Blob | null;
  src?: string | null;
  alt: string;
  className?: string;
}) {
  const local = useBlobUrl(src ? null : blob);
  const url = src || local;
  if (!url) return <div className={cn("bg-surface-sunken", className)} aria-hidden="true" />;
  // eslint-disable-next-line @next/next/no-img-element -- blob: and storage URLs
  return <img src={url} alt={alt} className={className} />;
}

/** A listing photo (saved or not yet uploaded). */
export function PhotoImage({
  photo,
  alt,
  className,
}: {
  photo: { url: string; blob: Blob | null } | undefined;
  alt: string;
  className?: string;
}) {
  return (
    <BlobImage
      blob={photo?.blob}
      src={photo?.blob ? null : photo?.url}
      alt={alt}
      className={className}
    />
  );
}

/** A headshot, or the agent's initials when there isn't one. */
export function Avatar({
  blob,
  url,
  name,
  className,
}: {
  blob?: Blob | null;
  url?: string | null;
  name: string;
  className?: string;
}) {
  if (blob || url)
    return (
      <BlobImage
        blob={blob}
        src={blob ? null : url}
        alt={name}
        className={cn("rounded-full object-cover", className)}
      />
    );
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-accent text-accent-ink font-display grid place-items-center rounded-full font-bold",
        className,
      )}
    >
      {initials || "?"}
    </span>
  );
}

export function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-line bg-surface rounded-card shadow-card border p-5 sm:p-6">
      <h2 className="text-ink-strong font-display text-lg font-bold">{title}</h2>
      {hint ? <p className="text-ink-muted mt-1 text-sm">{hint}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function TextArea({
  id,
  label,
  hint,
  className,
  ...props
}: {
  id: string;
  label: string;
  hint?: ReactNode;
} & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-ink-strong block text-sm font-medium">
        {label}
      </label>
      {hint ? <p className="text-ink-muted mt-1 text-sm">{hint}</p> : null}
      <textarea
        id={id}
        className="bg-surface text-ink rounded-control border-line-strong mt-1.5 min-h-32 w-full border px-3 py-2 text-base"
        {...props}
      />
    </div>
  );
}

export function Select({
  id,
  label,
  options,
  className,
  ...props
}: {
  id: string;
  label: string;
  options: readonly { value: string; label: string }[];
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-ink-strong block text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        className="bg-surface text-ink rounded-control border-line-strong mt-1.5 min-h-11 w-full border px-3 py-2 text-base"
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "warning" | "success";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-control border p-3 text-sm leading-relaxed",
        tone === "info" && "border-accent/30 bg-accent-soft text-ink",
        tone === "warning" && "border-warning/30 bg-warning-tint text-ink",
        tone === "success" && "border-green/30 bg-green-tint text-ink",
      )}
    >
      {children}
    </div>
  );
}
