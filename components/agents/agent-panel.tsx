"use client";

import {
  BadgeCheck,
  Clock,
  ExternalLink,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { AgentSignup } from "@/components/agents/agent-signup";
import { ListingForm } from "@/components/agents/listing-form";
import { Avatar, BlobImage, Notice } from "@/components/agents/shared";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { daysUntilStale, money, openHouseBadge, visibility } from "@/lib/agent-proto/rules";
import {
  deleteListing,
  getAgent,
  listListings,
  newKey,
  resetAll,
  saveAgent,
  saveListing,
  toWebp,
} from "@/lib/agent-proto/store";
import type { Agent, Listing, ListingPhoto, StandardStatus } from "@/lib/agent-proto/types";
import { cities } from "@/lib/data/home-showcase";
import { cn } from "@/lib/utils";

type View =
  | { kind: "listings" }
  | { kind: "edit"; listing: Listing | null }
  | { kind: "profile" }
  | { kind: "team" };

const townName = (slug: string) => cities.find((c) => c.slug === slug)?.name ?? slug;
const townLive = (slug: string) => cities.find((c) => c.slug === slug)?.status === "live";

/**
 * The realtor panel prototype. Everything lives in this browser (see
 * lib/agent-proto/store.ts). The "Home Hub team" tab stands in for the admin
 * dashboard so the whole loop (sign up, post, approve, live) can be tried in
 * one place.
 */
export function AgentPanel() {
  const [ready, setReady] = useState(false);
  const [agent, setAgent] = useState<Agent | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [view, setView] = useState<View>({ kind: "listings" });
  const [flash, setFlash] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [a, l] = await Promise.all([getAgent(), listListings()]);
    setAgent(a);
    setListings(l);
    setReady(true);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- IndexedDB only exists in the browser
    void reload();
  }, [reload]);

  const say = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 4000);
  };

  if (!ready) return <p className="text-ink-muted py-16 text-center">Loading your panel…</p>;

  if (!agent) {
    return (
      <AgentSignup
        onSaved={(a) => {
          setAgent(a);
          say("Your account is set up. Add your first listing.");
        }}
      />
    );
  }

  const waiting = listings.filter((l) => l.review === "waiting").length + (agent.verified ? 0 : 1);
  const tabs: { kind: View["kind"]; label: string }[] = [
    { kind: "listings", label: `My listings (${listings.length})` },
    { kind: "profile", label: "My profile" },
    { kind: "team", label: `Home Hub team${waiting ? ` (${waiting})` : ""}` },
  ];

  return (
    <div className="space-y-6">
      {/* who's signed in */}
      <div className="border-line bg-surface rounded-card shadow-card flex flex-wrap items-center gap-4 border p-4">
        <Avatar blob={agent.headshot} name={agent.fullName} className="size-14 text-lg" />
        <div className="min-w-0 flex-1">
          <p className="text-ink-strong font-display text-lg font-bold">{agent.fullName}</p>
          <p className="text-ink-muted text-sm">
            {agent.brokerage} · OK license {agent.licenseNumber}
          </p>
        </div>
        {agent.verified ? (
          <Badge tone="success">
            <BadgeCheck aria-hidden="true" className="size-3.5" /> License checked
          </Badge>
        ) : (
          <Badge tone="warning">
            <Clock aria-hidden="true" className="size-3.5" /> License check pending
          </Badge>
        )}
        <Button onClick={() => setView({ kind: "edit", listing: null })}>
          <Plus aria-hidden="true" /> Add a listing
        </Button>
      </div>

      <nav aria-label="Panel" className="border-line flex gap-1 overflow-x-auto border-b">
        {tabs.map((t) => (
          <button
            key={t.kind}
            type="button"
            onClick={() => setView({ kind: t.kind } as View)}
            aria-current={view.kind === t.kind ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-4 py-3 text-sm font-bold whitespace-nowrap",
              view.kind === t.kind
                ? "border-accent text-ink-strong"
                : "text-ink-muted hover:text-ink-strong border-transparent",
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {flash ? (
        <div role="status">
          <Notice tone="success">{flash}</Notice>
        </div>
      ) : null}

      {view.kind === "edit" ? (
        <ListingForm
          existing={view.listing}
          onCancel={() => setView({ kind: "listings" })}
          onSaved={async (l) => {
            await reload();
            setView({ kind: "listings" });
            say(
              view.listing
                ? "Listing saved."
                : `Posted. It shows on the ${townName(l.town)} page once the Home Hub team approves it.`,
            );
          }}
        />
      ) : null}

      {view.kind === "listings" ? (
        <MyListings
          agent={agent}
          listings={listings}
          onEdit={(l) => setView({ kind: "edit", listing: l })}
          onChanged={reload}
          say={say}
        />
      ) : null}

      {view.kind === "profile" ? (
        <AgentSignup
          existing={agent}
          onSaved={async (a) => {
            setAgent(a);
            say(
              a.verified
                ? "Profile saved."
                : "Profile saved. A changed license or brokerage is checked again.",
            );
          }}
        />
      ) : null}

      {view.kind === "team" ? (
        <TeamReview agent={agent} listings={listings} onChanged={reload} say={say} />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function MyListings({
  agent,
  listings,
  onEdit,
  onChanged,
  say,
}: {
  agent: Agent;
  listings: Listing[];
  onEdit: (l: Listing) => void;
  onChanged: () => Promise<void>;
  say: (m: string) => void;
}) {
  const [making, setMaking] = useState(false);

  if (!listings.length) {
    return (
      <div className="border-line bg-surface rounded-card border p-10 text-center">
        <p className="text-ink-strong font-display text-xl font-bold">No listings yet</p>
        <p className="text-ink-muted mt-2">Post your first home. It takes about two minutes.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button
            variant="secondary"
            disabled={making}
            onClick={async () => {
              setMaking(true);
              await addSampleListing(agent);
              await onChanged();
              setMaking(false);
              say(
                "Added a sample listing, already approved, so you can see it on the Broken Arrow page.",
              );
            }}
          >
            {making ? "Adding…" : "Add a sample listing"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ul className="space-y-4">
      {listings.map((l) => (
        <ListingRow
          key={l.ListingKey}
          listing={l}
          agent={agent}
          onEdit={() => onEdit(l)}
          onChanged={onChanged}
          say={say}
        />
      ))}
    </ul>
  );
}

function ListingRow({
  listing: l,
  agent,
  onEdit,
  onChanged,
  say,
}: {
  listing: Listing;
  agent: Agent;
  onEdit: () => void;
  onChanged: () => Promise<void>;
  say: (m: string) => void;
}) {
  const vis = visibility(l);
  const open = openHouseBadge(l);
  const left = daysUntilStale(l);

  const update = async (patch: Partial<Listing>, msg: string) => {
    const now = new Date().toISOString();
    await saveListing({ ...l, ...patch, ModificationTimestamp: now });
    await onChanged();
    say(msg);
  };

  const setStatus = (s: StandardStatus) =>
    update(
      {
        StandardStatus: s,
        StatusChangeTimestamp: new Date().toISOString(),
        confirmedAt: new Date().toISOString(),
      },
      s === "Closed"
        ? "Marked sold. It stays up as “Sold” for 30 days."
        : `Marked ${s.toLowerCase()}.`,
    );

  let where: React.ReactNode;
  if (vis.shown) {
    where = townLive(l.town) ? (
      <Badge tone="success">Live on the {townName(l.town)} page</Badge>
    ) : (
      <Badge tone="info">Approved · {townName(l.town)} page coming soon</Badge>
    );
  } else if (vis.reason === "waiting") {
    where = (
      <Badge tone="warning">
        Waiting for Home Hub approval{agent.verified ? "" : " and license check"}
      </Badge>
    );
  } else if (vis.reason === "stale") {
    where = <Badge tone="danger">Hidden · confirm it&rsquo;s still for sale</Badge>;
  } else if (vis.reason === "sold-expired") {
    where = <Badge tone="neutral">Sold · off the site after 30 days</Badge>;
  } else {
    where = <Badge tone="danger">Removed by Home Hub</Badge>;
  }

  return (
    <li className="border-line bg-surface rounded-card shadow-card grid gap-4 overflow-hidden border sm:grid-cols-[14rem_1fr]">
      <BlobImage
        blob={l.photos[0]?.blob}
        alt={l.UnparsedAddress}
        className="aspect-[4/3] h-full w-full object-cover sm:aspect-auto"
      />
      <div className="p-4 sm:py-5 sm:pr-5 sm:pl-0">
        <div className="flex flex-wrap items-center gap-2">
          {where}
          {open ? <Badge tone="sponsored">{open}</Badge> : null}
        </div>
        <p className="text-ink-strong font-display mt-2 text-2xl font-bold">{money(l.ListPrice)}</p>
        <p className="text-ink-strong font-medium">{l.UnparsedAddress}</p>
        <p className="text-ink-muted text-sm">
          {townName(l.town)} · {l.BedroomsTotal} bd · {l.BathroomsTotalInteger} ba ·{" "}
          {l.LivingArea.toLocaleString()} sq ft · {l.photos.length} photos
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label className="text-ink-muted flex items-center gap-2 text-sm">
            Status
            <select
              value={l.StandardStatus}
              onChange={(e) => setStatus(e.target.value as StandardStatus)}
              className="bg-surface text-ink rounded-control border-line-strong min-h-9 border px-2 text-sm"
            >
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Closed">Sold</option>
            </select>
          </label>
          {l.StandardStatus !== "Closed" ? (
            <Button
              size="sm"
              variant={left <= 3 ? "highlight" : "secondary"}
              onClick={() =>
                update(
                  { confirmedAt: new Date().toISOString() },
                  "Thanks. It stays up for another 14 days.",
                )
              }
              title="Listings hide themselves after 14 days without a check-in"
            >
              <RotateCcw aria-hidden="true" /> Still for sale{left > 0 ? ` · ${left}d left` : ""}
            </Button>
          ) : null}
          <Button size="sm" variant="secondary" onClick={onEdit}>
            <Pencil aria-hidden="true" /> Edit
          </Button>
          <a
            href={`/agents/listing?id=${l.ListingKey}`}
            className={buttonVariants({ size: "sm", variant: "secondary" })}
          >
            <ExternalLink aria-hidden="true" /> View
          </a>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              if (
                !window.confirm(
                  `Take down ${l.UnparsedAddress}? This deletes it from the prototype.`,
                )
              )
                return;
              await deleteListing(l.ListingKey);
              await onChanged();
              say("Listing taken down.");
            }}
          >
            <Trash2 aria-hidden="true" /> Take down
          </Button>
        </div>
        <p className="text-ink-muted mt-3 text-xs">
          Last updated {new Date(l.ModificationTimestamp).toLocaleDateString()} · {agent.fullName},{" "}
          {agent.brokerage}
        </p>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */

/** Stand-in for the admin dashboard (Council items I-01 and I-14). */
function TeamReview({
  agent,
  listings,
  onChanged,
  say,
}: {
  agent: Agent;
  listings: Listing[];
  onChanged: () => Promise<void>;
  say: (m: string) => void;
}) {
  const queue = listings.filter((l) => l.review !== "approved");
  return (
    <div className="space-y-6">
      <Notice>
        <ShieldCheck
          aria-hidden="true"
          className="text-accent-text mr-1.5 inline size-4 align-[-3px]"
        />
        Prototype only: this is what the Home Hub team sees. In the real site it lives in the admin
        dashboard, not in the agent&rsquo;s panel.
      </Notice>

      <section className="border-line bg-surface rounded-card border p-5">
        <h2 className="text-ink-strong font-display text-lg font-bold">License check</h2>
        <p className="text-ink-muted mt-1 text-sm">
          {agent.fullName} · {agent.brokerage} · license {agent.licenseNumber}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href="https://orec.us.thentiacloud.net/webs/orec/register/"
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <ExternalLink aria-hidden="true" /> Open the OREC license lookup
          </a>
          <Button
            size="sm"
            variant={agent.verified ? "secondary" : "primary"}
            onClick={async () => {
              await saveAgent({ ...agent, verified: !agent.verified });
              await onChanged();
              say(agent.verified ? "License check undone." : "License marked as checked.");
            }}
          >
            <BadgeCheck aria-hidden="true" />{" "}
            {agent.verified ? "Undo license check" : "Mark license checked"}
          </Button>
        </div>
      </section>

      <section className="border-line bg-surface rounded-card border p-5">
        <h2 className="text-ink-strong font-display text-lg font-bold">
          Listings waiting ({queue.length})
        </h2>
        {queue.length ? (
          <ul className="mt-4 space-y-3">
            {queue.map((l) => (
              <li
                key={l.ListingKey}
                className="border-line rounded-control flex flex-wrap items-center gap-3 border p-3"
              >
                <BlobImage
                  blob={l.photos[0]?.blob}
                  alt=""
                  className="h-14 w-20 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-ink-strong font-bold">
                    {money(l.ListPrice)} · {l.UnparsedAddress}
                  </p>
                  <p className="text-ink-muted text-sm">
                    {townName(l.town)} · {l.photos.length} photos · seller OK{" "}
                    {new Date(l.sellerConsentAt).toLocaleDateString()}
                    {l.review === "removed" ? " · removed" : ""}
                  </p>
                </div>
                <a
                  href={`/agents/listing?id=${l.ListingKey}`}
                  className={buttonVariants({ size: "sm", variant: "ghost" })}
                >
                  Preview
                </a>
                <Button
                  size="sm"
                  disabled={!agent.verified}
                  title={agent.verified ? undefined : "Check the agent's license first"}
                  onClick={async () => {
                    await saveListing({
                      ...l,
                      review: "approved",
                      confirmedAt: new Date().toISOString(),
                    });
                    await onChanged();
                    say("Approved. It's on the town page now.");
                  }}
                >
                  Approve
                </Button>
                {l.review !== "removed" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await saveListing({ ...l, review: "removed" });
                      await onChanged();
                      say("Listing removed from the site.");
                    }}
                  >
                    Remove
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted mt-2 text-sm">Nothing waiting.</p>
        )}
        {!agent.verified && queue.length ? (
          <p className="text-warning mt-3 text-sm">
            Check the agent&rsquo;s license before approving their listings.
          </p>
        ) : null}
      </section>

      <section className="border-line rounded-card border border-dashed p-5">
        <h2 className="text-ink-strong font-display text-base font-bold">Start over</h2>
        <p className="text-ink-muted mt-1 text-sm">
          Clears the sample agent and every listing in this browser.
        </p>
        <Button
          size="sm"
          variant="danger"
          className="mt-3"
          onClick={async () => {
            if (!window.confirm("Clear the whole prototype in this browser?")) return;
            await resetAll();
            window.location.reload();
          }}
        >
          Clear the prototype
        </Button>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** A ready-made Broken Arrow listing, built from the site's own house photos. */
async function addSampleListing(agent: Agent) {
  const photos: ListingPhoto[] = [];
  for (const n of [5, 1, 2, 3]) {
    try {
      const res = await fetch(`/broken-arrow/house-${n}.jpg?v=3`);
      if (!res.ok) continue;
      const { blob, width, height } = await toWebp(await res.blob());
      photos.push({ id: newKey(), blob, width, height });
    } catch {
      /* skip a missing photo */
    }
  }
  const now = new Date().toISOString();
  const nextSat = new Date();
  nextSat.setDate(nextSat.getDate() + ((6 - nextSat.getDay() + 7) % 7 || 7));
  await saveListing({
    ListingKey: newKey(),
    ListingId: "",
    UnparsedAddress: "2209 W Washington St",
    town: "broken-arrow",
    PostalCode: "74011",
    ListPrice: 489900,
    BedroomsTotal: 4,
    BathroomsTotalInteger: 3,
    LivingArea: 3120,
    LotSizeAcres: 0.31,
    YearBuilt: 2016,
    PropertyType: "Single family",
    PublicRemarks:
      "Sample listing. Four bedrooms on a quiet cul-de-sac in Forest Ridge: open kitchen with a walk-in pantry, covered back patio, three-car garage and a fenced yard that backs to green space. Minutes from the Creek Turnpike and the Rose District.",
    StandardStatus: "Active",
    StatusChangeTimestamp: now,
    VirtualTourURLUnbranded: "",
    videoUrl: "",
    openHouseDate: localDate(nextSat),
    openHouseStart: "13:00",
    openHouseEnd: "15:00",
    photos,
    sellerConsentAt: now,
    review: "approved",
    ModificationTimestamp: now,
    confirmedAt: now,
    createdAt: now,
  });
  if (!agent.verified) await saveAgent({ ...agent, verified: true });
}

/** yyyy-mm-dd in local time (toISOString would shift late-evening dates to tomorrow). */
function localDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
