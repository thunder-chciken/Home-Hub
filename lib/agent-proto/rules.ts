import { FRESH_DAYS, SOLD_DAYS, type Listing } from "./types";

/*
 * Pure rules for the realtor panel prototype. No browser APIs here, so the
 * unit tests can cover them.
 */

const DAY = 86_400_000;

/**
 * Fair Housing Act §3604(c): ads may describe the home, never the people who
 * should live in it. These are the phrases HUD guidance and MLS fair-housing
 * training flag most often. A match is a warning, not a block: some uses are
 * fine ("family room"), so the agent decides.
 */
const FAIR_HOUSING_PHRASES: readonly { pattern: RegExp; tip: string }[] = [
  {
    pattern: /\bperfect for (young )?(famil(y|ies)|couples?|singles?|newlyweds|kids)\b/i,
    tip: "Describe the space, not who should live there.",
  },
  {
    pattern:
      /\bideal for (famil(y|ies)|couples?|singles?|retirees|empty[- ]nesters|seniors|students)\b/i,
    tip: "Describe the space, not who should live there.",
  },
  {
    pattern: /\b(empty[- ]nesters?|bachelor pad|mother[- ]in[- ]law)\b/i,
    tip: 'Try "downsizing-friendly", "studio" or "guest suite".',
  },
  {
    pattern: /\b(no (kids|children)|adults? only|mature (person|couple))\b/i,
    tip: "Limits on children are only lawful in qualified 55+ housing.",
  },
  {
    pattern: /\b(christian|catholic|jewish|muslim) (home|neighbou?rhood|community|family)\b/i,
    tip: 'Leave religion out; name the place instead ("near St. Anne\'s").',
  },
  {
    pattern: /\b(white|black|hispanic|asian) (neighbou?rhood|area|community)\b/i,
    tip: "Never describe the people in an area.",
  },
  {
    pattern: /\b(exclusive|integrated|ethnic) (neighbou?rhood|community)\b/i,
    tip: "Describe amenities, not who lives nearby.",
  },
  {
    pattern: /\b(able[- ]bodied|no wheelchairs|handicapped)\b/i,
    tip: 'Describe features ("step-free entry"), not abilities.',
  },
  {
    pattern: /\b(safe|crime[- ]free) (neighbou?rhood|area|street)\b/i,
    tip: '"Safe" can read as a coded claim; point to facts instead.',
  },
];

export type FairHousingFlag = { phrase: string; tip: string };

export function fairHousingFlags(text: string): FairHousingFlag[] {
  const flags: FairHousingFlag[] = [];
  for (const { pattern, tip } of FAIR_HOUSING_PHRASES) {
    const match = text.match(pattern);
    if (match) flags.push({ phrase: match[0], tip });
  }
  return flags;
}

/** Why a listing is, or is not, showing on the public town pages. */
export type Visibility =
  | { shown: true; label: string }
  | { shown: false; reason: "waiting" | "removed" | "stale" | "sold-expired" | "expired" };

export function visibility(listing: Listing, now = Date.now()): Visibility {
  if (listing.review === "removed") return { shown: false, reason: "removed" };
  if (listing.review === "waiting") return { shown: false, reason: "waiting" };
  if (listing.expiresAt && Date.parse(listing.expiresAt) <= now) {
    return { shown: false, reason: "expired" };
  }

  if (listing.StandardStatus === "Closed") {
    const since = now - Date.parse(listing.StatusChangeTimestamp);
    return since > SOLD_DAYS * DAY
      ? { shown: false, reason: "sold-expired" }
      : { shown: true, label: "Sold" };
  }

  const age = now - Date.parse(listing.confirmedAt);
  if (age > FRESH_DAYS * DAY) return { shown: false, reason: "stale" };

  return { shown: true, label: listing.StandardStatus === "Pending" ? "Pending" : "Active" };
}

/** Days until the agent has to confirm the listing again (0 when overdue). */
export function daysUntilStale(listing: Listing, now = Date.now()): number {
  const left = FRESH_DAYS - (now - Date.parse(listing.confirmedAt)) / DAY;
  return Math.max(0, Math.ceil(left));
}

/** Whole days until the listing comes down for good, or null if unknown. */
export function daysUntilExpiry(listing: Listing, now = Date.now()): number | null {
  if (!listing.expiresAt) return null;
  return Math.max(0, Math.ceil((Date.parse(listing.expiresAt) - now) / DAY));
}

/** "Open house Sat" for an open house in the next 7 days, else null. */
export function openHouseBadge(listing: Listing, now = new Date()): string | null {
  if (!listing.openHouseDate) return null;
  const end = new Date(`${listing.openHouseDate}T${listing.openHouseEnd || "23:59"}`);
  if (Number.isNaN(end.getTime()) || end.getTime() < now.getTime()) return null;
  const days = (end.getTime() - now.getTime()) / DAY;
  if (days > 7) return null;
  const day = end.toLocaleDateString("en-US", { weekday: "short" });
  return `Open house ${day}`;
}

/** An embeddable player URL for a YouTube, Vimeo or Matterport link, or null. */
export function embedUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, "");

  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "youtube.com") {
    const id =
      url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1];
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = url.pathname.match(/(\d{6,})/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  if (host === "my.matterport.com") {
    const id = url.searchParams.get("m");
    return id ? `https://my.matterport.com/show/?m=${encodeURIComponent(id)}` : null;
  }
  return null;
}

export function money(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

/** "Listed by Jane Doe, Acme Realty": OREC wants the brokerage on every ad. */
export function listedBy(agentName: string, brokerage: string): string {
  return `Listed by ${agentName}, ${brokerage}`;
}
