import { describe, expect, it } from "vitest";

import { createBeaconLimiter } from "@/lib/ad-events/beacon-limit";
import { pivotCounts } from "@/lib/ad-events/report";
import {
  monthInTimeZone,
  parseAdEventBody,
  resolveReportMonth,
  shiftMonth,
} from "@/lib/validation/ad-event";

/**
 * The advertiser beacon contract and the monthly report arithmetic. Sponsors
 * are shown these numbers, so a miscount is a claim we cannot stand behind.
 */

describe("parseAdEventBody", () => {
  it("accepts the beacon the town pages send", () => {
    expect(parseAdEventBody('{"b":"story-remodeling","t":"broken-arrow","e":"call"}')).toEqual({
      b: "story-remodeling",
      t: "broken-arrow",
      e: "call",
    });
  });

  it("accepts every event kind", () => {
    for (const e of ["view", "profile", "call", "text", "website", "reviews"]) {
      expect(parseAdEventBody(JSON.stringify({ b: "a", t: "b", e }))?.e).toBe(e);
    }
  });

  it("drops extra keys rather than storing them", () => {
    const parsed = parseAdEventBody(
      JSON.stringify({ b: "a", t: "b", e: "view", email: "someone@example.com" }),
    );
    expect(parsed).toEqual({ b: "a", t: "b", e: "view" });
  });

  it.each([
    ["empty body", ""],
    ["not JSON", "b=story&t=town&e=call"],
    ["JSON that is not an object", '"call"'],
    ["unknown event", '{"b":"a","t":"b","e":"click"}'],
    ["uppercase slug", '{"b":"Story-Remodeling","t":"broken-arrow","e":"call"}'],
    ["slug with spaces", '{"b":"story remodeling","t":"broken-arrow","e":"call"}'],
    ["missing town", '{"b":"story-remodeling","e":"call"}'],
    ["slug over 80 chars", JSON.stringify({ b: "a".repeat(81), t: "b", e: "call" })],
    ["oversized body", JSON.stringify({ b: "a", t: "b", e: "call", pad: "x".repeat(600) })],
  ])("rejects %s", (_label, body) => {
    expect(parseAdEventBody(body)).toBeNull();
  });
});

describe("report month", () => {
  it("uses a valid ?month= as given", () => {
    expect(resolveReportMonth("2026-11")).toBe("2026-11");
  });

  it("falls back to the current Central-time month for anything else", () => {
    // 03:00 UTC on 1 Dec is still 30 Nov in Central time.
    const now = new Date("2026-12-01T03:00:00Z");
    expect(resolveReportMonth(undefined, now)).toBe("2026-11");
    expect(resolveReportMonth("2026-13", now)).toBe("2026-11");
    expect(resolveReportMonth("garbage", now)).toBe("2026-11");
    expect(monthInTimeZone(new Date("2026-12-01T07:00:00Z"))).toBe("2026-12");
  });

  it("shifts across year boundaries", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });
});

describe("pivotCounts", () => {
  it("makes one row per business and town, with contacts = call + text + website", () => {
    const rows = pivotCounts([
      { business: "story-remodeling", town: "broken-arrow", event: "view", events: 120 },
      { business: "story-remodeling", town: "broken-arrow", event: "call", events: "7" },
      { business: "story-remodeling", town: "broken-arrow", event: "text", events: 2 },
      { business: "story-remodeling", town: "broken-arrow", event: "website", events: 4 },
      { business: "story-remodeling", town: "broken-arrow", event: "reviews", events: 9 },
      { business: "story-remodeling", town: "tulsa", event: "view", events: 3 },
      { business: "ignored", town: "x", event: "not-an-event", events: 99 },
    ]);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      business: "story-remodeling",
      town: "broken-arrow",
      counts: { view: 120, profile: 0, call: 7, text: 2, website: 4, reviews: 9 },
      contacts: 13,
    });
    expect(rows[1]?.town).toBe("tulsa");
    expect(rows[1]?.contacts).toBe(0);
  });
});

describe("createBeaconLimiter", () => {
  it("allows up to the limit per key per window, then resets", () => {
    const limiter = createBeaconLimiter({ max: 3, windowMs: 1_000 });
    expect([1, 2, 3, 4].map(() => limiter.hit("1.2.3.4", 0))).toEqual([true, true, true, false]);
    expect(limiter.hit("5.6.7.8", 0)).toBe(true);
    expect(limiter.hit("1.2.3.4", 1_000)).toBe(true);
  });

  it("does not grow without bound", () => {
    const limiter = createBeaconLimiter({ max: 1, windowMs: 1_000, maxKeys: 10 });
    for (let i = 0; i < 50; i += 1) limiter.hit(`ip-${i}`, 0);
    expect(limiter.size()).toBeLessThanOrEqual(10);
  });
});
