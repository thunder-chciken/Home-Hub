"use client";

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Mail,
  MessageSquare,
  Phone,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Avatar, Notice, PhotoImage } from "@/components/agents/shared";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { embedUrl, listedBy, money, openHouseBadge, visibility } from "@/lib/agent-proto/rules";
import { currentUserId, getListing, listAgentListings } from "@/lib/agent-proto/store";
import type { Agent, Listing } from "@/lib/agent-proto/types";
import { cities } from "@/lib/data/home-showcase";

const townName = (slug: string) => cities.find((c) => c.slug === slug)?.name ?? slug;

/**
 * The public listing page (Council items I-02, I-06, I-09, I-10). Calls,
 * texts and emails go only to the listing agent: no form, no middleman.
 */
export function ListingView({ id }: { id: string }) {
  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "missing" }
    | { kind: "ok"; listing: Listing; agent: Agent | null; more: Listing[] }
  >({ kind: "loading" });
  const [photo, setPhoto] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const found = await getListing(id);
        if (!live) return;
        if (!found) return setState({ kind: "missing" });
        const all = await listAgentListings(found.listing.agentId);
        if (!live) return;
        const more = all.filter((l) => l.ListingKey !== id && visibility(l).shown).slice(0, 3);
        setState({ kind: "ok", listing: found.listing, agent: found.agent, more });
        // Count the view for the agent's stats, but not the agent looking at
        // their own listing, and not a preview of one that isn't public.
        if (visibility(found.listing).shown && (await currentUserId()) !== found.listing.agentId) {
          track(found.listing.ListingKey, "view");
        }
      } catch {
        if (live) setState({ kind: "missing" });
      }
    })();
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    if (photo === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPhoto(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [photo]);

  if (state.kind === "loading") return <p className="text-ink-muted py-16 text-center">Loading…</p>;
  if (state.kind === "missing")
    return (
      <div className="py-16 text-center">
        <p className="text-ink-strong font-display text-xl font-bold">
          This listing isn&rsquo;t here.
        </p>
        <p className="text-ink-muted mt-2">It may have sold or been taken down by the agent.</p>
      </div>
    );

  const { listing: l, agent, more } = state;
  const vis = visibility(l);
  const open = openHouseBadge(l);
  const video = l.videoUrl ? embedUrl(l.videoUrl) : null;
  const tour = l.VirtualTourURLUnbranded ? embedUrl(l.VirtualTourURLUnbranded) : null;
  const digits = agent?.phone.replace(/\D/g, "") ?? "";
  const subject = encodeURIComponent(`${l.UnparsedAddress}, ${townName(l.town)}`);
  const hero = l.photos[0];

  return (
    <article className="space-y-8">
      {!vis.shown ? (
        <Notice tone="warning">
          Preview only. This listing isn&rsquo;t public yet
          {vis.reason === "waiting"
            ? ": it's waiting for Home Hub approval."
            : vis.reason === "stale"
              ? ": the agent needs to confirm it's still for sale."
              : vis.reason === "expired"
                ? ": its six months are up."
                : "."}
        </Notice>
      ) : null}

      {/* gallery */}
      <div className="grid gap-2 md:grid-cols-[2fr_1fr]">
        <button
          type="button"
          className="relative overflow-hidden rounded-[18px]"
          onClick={() => setPhoto(0)}
        >
          <PhotoImage
            photo={hero}
            alt={`${l.UnparsedAddress}, photo 1`}
            className="aspect-[16/10] w-full object-cover"
          />
          <span className="absolute top-3 left-3 flex gap-2">
            <Badge tone={l.StandardStatus === "Active" ? "success" : "warning"}>
              {l.StandardStatus === "Closed" ? "Sold" : l.StandardStatus}
            </Badge>
            {open ? <Badge tone="sponsored">{open}</Badge> : null}
          </span>
        </button>
        <div className="hidden grid-rows-2 gap-2 md:grid">
          {l.photos.slice(1, 3).map((p, i) => (
            <button
              key={p.id}
              type="button"
              className="relative overflow-hidden rounded-[18px]"
              onClick={() => setPhoto(i + 1)}
            >
              <PhotoImage photo={p} alt={`Photo ${i + 2}`} className="h-full w-full object-cover" />
              {i === 1 && l.photos.length > 3 ? (
                <span className="absolute inset-0 grid place-items-center bg-black/45 text-lg font-bold text-white">
                  +{l.photos.length - 3} photos
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-8">
          <header>
            <p className="text-ink-strong font-display text-4xl font-extrabold tracking-tight">
              {money(l.ListPrice)}
            </p>
            <h1 className="text-ink-strong mt-1 text-xl font-bold">{l.UnparsedAddress}</h1>
            <p className="text-ink-muted">
              {townName(l.town)}, OK {l.PostalCode}
            </p>
            <dl className="border-line mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border bg-[var(--color-line)] sm:grid-cols-4">
              {[
                ["Beds", l.BedroomsTotal],
                ["Baths", l.BathroomsTotalInteger],
                ["Sq ft", l.LivingArea.toLocaleString()],
                ["Year built", l.YearBuilt ?? "—"],
                ["Lot", l.LotSizeAcres ? `${l.LotSizeAcres} ac` : "—"],
                ["Type", l.PropertyType],
                ["Status", l.StandardStatus === "Closed" ? "Sold" : l.StandardStatus],
                ["MLS #", l.ListingId || "—"],
              ].map(([k, v]) => (
                <div key={k as string} className="bg-surface p-3">
                  <dt className="text-ink-muted text-xs font-bold tracking-wide uppercase">{k}</dt>
                  <dd className="text-ink-strong mt-0.5 font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          </header>

          {open ? (
            <div className="border-highlight-ink/30 bg-highlight-soft rounded-card flex items-center gap-3 border p-4">
              <CalendarDays aria-hidden="true" className="text-highlight-ink size-6" />
              <p className="text-ink-strong font-bold">
                Open house{" "}
                {new Date(`${l.openHouseDate}T12:00`).toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
                {l.openHouseStart
                  ? `, ${fmtTime(l.openHouseStart)}–${fmtTime(l.openHouseEnd)}`
                  : ""}
              </p>
            </div>
          ) : null}

          {l.PublicRemarks ? (
            <section>
              <h2 className="text-ink-strong font-display text-xl font-bold">About this home</h2>
              <p className="text-ink mt-3 leading-relaxed whitespace-pre-line">{l.PublicRemarks}</p>
            </section>
          ) : null}

          {video ? (
            <section>
              <h2 className="text-ink-strong font-display text-xl font-bold">Video</h2>
              <iframe
                src={video}
                title="Listing video"
                className="mt-3 aspect-video w-full rounded-[14px]"
                allow="fullscreen; picture-in-picture"
                loading="lazy"
              />
            </section>
          ) : null}
          {tour ? (
            <section>
              <h2 className="text-ink-strong font-display text-xl font-bold">3D tour</h2>
              <iframe
                src={tour}
                title="3D tour"
                className="mt-3 aspect-video w-full rounded-[14px]"
                allow="fullscreen; xr-spatial-tracking"
                loading="lazy"
              />
            </section>
          ) : null}

          <p className="text-ink-muted border-line border-t pt-4 text-sm">
            {agent ? listedBy(agent.fullName, agent.brokerage) : "Listed by a local agent"} · Last
            updated {new Date(l.ModificationTimestamp).toLocaleDateString()}. Information from the
            listing agent; confirm details and availability with them.
          </p>
        </div>

        {/* agent card */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="border-line bg-surface rounded-card shadow-card border p-5">
            {agent ? (
              <>
                <div className="flex items-center gap-4">
                  <Avatar
                    url={agent.headshotUrl}
                    name={agent.fullName}
                    className="size-16 text-xl"
                  />
                  <div>
                    <p className="text-ink-strong font-display text-lg font-bold">
                      {agent.fullName}
                    </p>
                    <p className="text-ink-muted text-sm">{agent.brokerage}</p>
                  </div>
                </div>
                {agent.bio ? (
                  <p className="text-ink mt-4 text-sm leading-relaxed">{agent.bio}</p>
                ) : null}
                <div className="mt-5 grid gap-2">
                  <a
                    href={`tel:${digits}`}
                    onClick={() => track(l.ListingKey, "call")}
                    className={buttonVariants({ block: true })}
                  >
                    <Phone aria-hidden="true" /> Call {agent.phone}
                  </a>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={`sms:${digits}`}
                      onClick={() => track(l.ListingKey, "text")}
                      className={buttonVariants({ variant: "secondary" })}
                    >
                      <MessageSquare aria-hidden="true" /> Text
                    </a>
                    <a
                      href={`mailto:${agent.email}?subject=${subject}`}
                      onClick={() => track(l.ListingKey, "email")}
                      className={buttonVariants({ variant: "secondary" })}
                    >
                      <Mail aria-hidden="true" /> Email
                    </a>
                  </div>
                </div>
                <p className="text-ink-muted mt-4 text-xs leading-relaxed">
                  You&rsquo;re contacting {agent.fullName.split(" ")[0]} directly. Home Hub never
                  sells or shares your details.
                </p>
              </>
            ) : (
              <p className="text-ink-muted text-sm">Agent details unavailable.</p>
            )}
          </div>
        </aside>
      </div>

      {more.length ? (
        <section>
          <h2 className="text-ink-strong font-display text-xl font-bold">
            More from {agent?.fullName ?? "this agent"}
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {more.map((m) => (
              <li key={m.ListingKey}>
                <a
                  href={`/agents/listing?id=${m.ListingKey}`}
                  className="border-line bg-surface rounded-card block overflow-hidden border"
                >
                  <PhotoImage
                    photo={m.photos[0]}
                    alt=""
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="p-3">
                    <p className="text-ink-strong font-bold">{money(m.ListPrice)}</p>
                    <p className="text-ink-muted text-sm">{m.UnparsedAddress}</p>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* lightbox */}
      {photo !== null && l.photos[photo] ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photos"
          className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4"
          onClick={() => setPhoto(null)}
        >
          <PhotoImage
            photo={l.photos[photo]}
            alt={`Photo ${photo + 1} of ${l.photos.length}`}
            className="max-h-[85vh] max-w-full rounded object-contain"
          />
          <p className="absolute bottom-4 text-sm text-white/80">
            {photo + 1} / {l.photos.length}
          </p>
          <button
            type="button"
            aria-label="Close"
            className="absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-white/15 text-white"
            onClick={() => setPhoto(null)}
          >
            <X aria-hidden="true" />
          </button>
          {l.photos.length > 1 ? (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                className="absolute left-4 grid size-11 place-items-center rounded-full bg-white/15 text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  setPhoto((photo - 1 + l.photos.length) % l.photos.length);
                }}
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                className="absolute right-4 grid size-11 place-items-center rounded-full bg-white/15 text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  setPhoto((photo + 1) % l.photos.length);
                }}
              >
                <ChevronRight aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/** Stats beacon for the agent dashboard (POST /api/listing-track). No cookies. */
function track(id: string, e: "view" | "call" | "text" | "email") {
  const body = JSON.stringify({ l: id, e });
  if (navigator.sendBeacon?.("/api/listing-track", body)) return;
  void fetch("/api/listing-track", { method: "POST", body, keepalive: true }).catch(() => {});
}

function fmtTime(t: string) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const d = new Date();
  d.setHours(h ?? 0, m ?? 0);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
