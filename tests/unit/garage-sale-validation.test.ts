import { describe, expect, it } from "vitest";

import {
  garageSaleSchema,
  resolveRevealAt,
  revealOptionFor,
  REVEAL_OPTIONS,
  roundCoordinate,
} from "@/lib/validation/garage-sale";

/**
 * The posting schema and the reveal arithmetic.
 *
 * Every assertion here is about the same thing: a poster's address should not
 * become public earlier than they chose, and should not be published at a
 * precision they did not agree to.
 */

function validInput(overrides: Record<string, unknown> = {}) {
  // Far enough out to stay valid regardless of when the suite runs.
  const start = new Date(Date.now() + 14 * 24 * 60 * 60_000).toISOString().slice(0, 10);

  return {
    title: "Multi-family sale on Willow Bend",
    description:
      "Furniture, tools, kids' clothes and a lot of books. Cash preferred, early birds welcome.",
    marketId: "3f1c8b64-4a2d-4c7e-8b21-9f0d5e6a7c31",
    addressLine1: "1420 Willow Bend Drive",
    addressLine2: "",
    zipCode: "75093",
    neighborhood: "Willow Bend",
    startDate: start,
    startTime: "08:00",
    endTime: "14:00",
    rainDate: "",
    revealOption: "12h",
    itemCategories: ["Furniture", "Books"],
    paymentMethods: ["Cash"],
    accessNotes: "",
    publicContact: "",
    website: "",
    contactName: "Sam",
    contactEmail: "sam@example.com",
    rulesAccepted: "on",
    ...overrides,
  };
}

describe("garage sale schema", () => {
  it("accepts a complete listing", () => {
    const result = garageSaleSchema.safeParse(validInput());
    expect(result.success).toBe(true);
  });

  it("normalises a ZIP+4 down to five digits", () => {
    const result = garageSaleSchema.safeParse(validInput({ zipCode: "75093-4412" }));
    expect(result.success).toBe(true);
    expect(result.success && result.data.zipCode).toBe("75093");
  });

  it("refuses a ZIP that is not a ZIP", () => {
    const result = garageSaleSchema.safeParse(validInput({ zipCode: "ABCDE" }));
    expect(result.success).toBe(false);
  });

  it("requires a street address — the listing is worthless without one", () => {
    const result = garageSaleSchema.safeParse(validInput({ addressLine1: "" }));
    expect(result.success).toBe(false);
  });

  it("refuses a sale that ends before it starts", () => {
    const result = garageSaleSchema.safeParse(validInput({ startTime: "14:00", endTime: "08:00" }));
    expect(result.success).toBe(false);
  });

  it("refuses a date in the past", () => {
    const result = garageSaleSchema.safeParse(validInput({ startDate: "2020-04-11" }));
    expect(result.success).toBe(false);
  });

  it("refuses a date years out, which is nearly always a mistyped year", () => {
    const far = new Date(Date.now() + 400 * 24 * 60 * 60_000).toISOString().slice(0, 10);
    const result = garageSaleSchema.safeParse(validInput({ startDate: far }));
    expect(result.success).toBe(false);
  });

  it("requires the rules to be accepted", () => {
    const result = garageSaleSchema.safeParse(validInput({ rulesAccepted: false }));
    expect(result.success).toBe(false);
  });

  it("refuses a filled honeypot", () => {
    const result = garageSaleSchema.safeParse(validInput({ website: "http://spam.example" }));
    expect(result.success).toBe(false);
  });
});

describe("reveal times", () => {
  const start = new Date("2026-05-02T13:00:00Z");

  it("defaults to twelve hours before the sale", () => {
    expect(resolveRevealAt("12h", start).toISOString()).toBe("2026-05-02T01:00:00.000Z");
  });

  it("puts the day-before option a full day earlier", () => {
    expect(resolveRevealAt("24h", start).toISOString()).toBe("2026-05-01T13:00:00.000Z");
  });

  it("puts the most private option exactly at the opening", () => {
    expect(resolveRevealAt("start", start).toISOString()).toBe(start.toISOString());
  });

  it("only publishes immediately when that is what was asked for", () => {
    const now = new Date("2026-04-01T00:00:00Z");
    expect(resolveRevealAt("approved", start, now).toISOString()).toBe(now.toISOString());

    // Every other option lands strictly before the sale and strictly after now,
    // so nothing else can accidentally behave like "publish it right away".
    for (const option of REVEAL_OPTIONS) {
      if (option.value === "approved") continue;
      const at = resolveRevealAt(option.value, start, now);
      expect(at.getTime()).toBeGreaterThan(now.getTime());
      expect(at.getTime()).toBeLessThanOrEqual(start.getTime());
    }
  });
});

describe("public coordinates", () => {
  it("rounds to two decimal places, about a kilometre", () => {
    expect(roundCoordinate(33.019812)).toBe(33.02);
    expect(roundCoordinate(-96.698901)).toBe(-96.7);
  });

  it("never keeps a third decimal, which would be house-level", () => {
    for (const value of [33.014, 33.015, 33.016, -96.694, -96.696, 33.0198123]) {
      // Compared as text: `33.02 * 100` is 3302.0000000000005 in binary floating
      // point, so arithmetic is the wrong tool for asking about decimal places.
      const decimals = String(roundCoordinate(value)).split(".")[1] ?? "";
      expect(decimals.length).toBeLessThanOrEqual(2);
    }
  });

  it("is stable — the pin does not wander between reads", () => {
    expect(roundCoordinate(33.019812)).toBe(roundCoordinate(33.019812));
  });
});

describe("reading a reveal time back", () => {
  const start = new Date("2026-05-02T13:00:00Z");

  it("round-trips every option", () => {
    // The dashboard preselects this control. If the read-back disagreed with
    // what was written, a poster would be shown a privacy setting that is not
    // the one their listing is actually using.
    for (const option of REVEAL_OPTIONS) {
      if (option.value === "approved") continue;
      expect(revealOptionFor(start, resolveRevealAt(option.value, start))).toBe(option.value);
    }
  });

  it("reads a reveal time already in the past as immediate", () => {
    const longBefore = new Date(start.getTime() - 40 * 60 * 60_000);
    expect(revealOptionFor(start, longBefore)).toBe("approved");
  });

  it("tolerates the odd minute of drift without changing meaning", () => {
    const nearlyTwelve = new Date(start.getTime() - 12 * 60 * 60_000 - 90_000);
    expect(revealOptionFor(start, nearlyTwelve)).toBe("12h");
  });
});
