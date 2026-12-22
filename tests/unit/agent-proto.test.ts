import { describe, expect, it } from "vitest";

import { embedUrl, fairHousingFlags, openHouseBadge, visibility } from "@/lib/agent-proto/rules";
import type { Listing } from "@/lib/agent-proto/types";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-21T12:00:00Z");
const iso = (msAgo: number) => new Date(NOW - msAgo).toISOString();

function listing(patch: Partial<Listing> = {}): Listing {
  return {
    ListingKey: "k",
    agentId: "a",
    ListingId: "",
    UnparsedAddress: "1 Main St",
    town: "broken-arrow",
    PostalCode: "74012",
    ListPrice: 300000,
    BedroomsTotal: 3,
    BathroomsTotalInteger: 2,
    LivingArea: 1800,
    LotSizeAcres: null,
    YearBuilt: null,
    PropertyType: "Single family",
    PublicRemarks: "",
    StandardStatus: "Active",
    StatusChangeTimestamp: iso(0),
    VirtualTourURLUnbranded: "",
    videoUrl: "",
    openHouseDate: "",
    openHouseStart: "",
    openHouseEnd: "",
    photos: [],
    sellerConsentAt: iso(0),
    review: "approved",
    ModificationTimestamp: iso(0),
    confirmedAt: iso(0),
    createdAt: iso(0),
    ...patch,
  };
}

describe("fair-housing flags", () => {
  it("flags phrases about who should live there", () => {
    expect(fairHousingFlags("Perfect for young families!").map((f) => f.phrase)).toEqual([
      "Perfect for young families",
    ]);
    expect(fairHousingFlags("No kids, adults only")).toHaveLength(1);
  });
  it("leaves plain descriptions alone", () => {
    expect(fairHousingFlags("Family room, walk-in closet, close to schools")).toEqual([]);
  });
});

describe("visibility", () => {
  it("hides listings waiting for approval or removed", () => {
    expect(visibility(listing({ review: "waiting" }), NOW)).toEqual({
      shown: false,
      reason: "waiting",
    });
    expect(visibility(listing({ review: "removed" }), NOW)).toEqual({
      shown: false,
      reason: "removed",
    });
  });
  it("hides a listing nobody has confirmed in 14 days", () => {
    expect(visibility(listing({ confirmedAt: iso(13 * DAY) }), NOW).shown).toBe(true);
    expect(visibility(listing({ confirmedAt: iso(15 * DAY) }), NOW)).toEqual({
      shown: false,
      reason: "stale",
    });
  });
  it("keeps sold homes up for 30 days", () => {
    const sold = (ago: number) =>
      listing({
        StandardStatus: "Closed",
        StatusChangeTimestamp: iso(ago),
        confirmedAt: iso(60 * DAY),
      });
    expect(visibility(sold(10 * DAY), NOW)).toEqual({ shown: true, label: "Sold" });
    expect(visibility(sold(31 * DAY), NOW)).toEqual({ shown: false, reason: "sold-expired" });
  });
});

describe("open house badge", () => {
  const now = new Date("2026-12-21T12:00:00");
  it("shows the week of and expires after", () => {
    expect(
      openHouseBadge(listing({ openHouseDate: "2026-12-26", openHouseEnd: "15:00" }), now),
    ).toBe("Open house Sat");
    expect(
      openHouseBadge(listing({ openHouseDate: "2026-12-20", openHouseEnd: "15:00" }), now),
    ).toBeNull();
    expect(openHouseBadge(listing({ openHouseDate: "2027-01-15" }), now)).toBeNull();
  });
});

describe("embed links", () => {
  it("turns share links into players", () => {
    expect(embedUrl("https://youtu.be/abc123")).toBe(
      "https://www.youtube-nocookie.com/embed/abc123",
    );
    expect(embedUrl("https://www.youtube.com/watch?v=abc123")).toBe(
      "https://www.youtube-nocookie.com/embed/abc123",
    );
    expect(embedUrl("https://vimeo.com/76979871")).toBe("https://player.vimeo.com/video/76979871");
    expect(embedUrl("https://my.matterport.com/show/?m=SxQL3iGyoDo")).toBe(
      "https://my.matterport.com/show/?m=SxQL3iGyoDo",
    );
  });
  it("rejects anything else", () => {
    expect(embedUrl("https://example.com/video.mp4")).toBeNull();
    expect(embedUrl("not a url")).toBeNull();
  });
});
