import { describe, expect, it } from "vitest";

import { cn, formatCents, formatInMarketTimezone, zonedTimeToUtc } from "@/lib/utils";

describe("cn", () => {
  it("lets later Tailwind utilities win over earlier ones", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("drops falsy values", () => {
    expect(cn("a", false && "b", undefined, "c")).toBe("a c");
  });
});

describe("formatCents", () => {
  it("renders whole-dollar prices without cents", () => {
    expect(formatCents(7900)).toBe("$79");
    expect(formatCents(19900)).toBe("$199");
  });

  it("renders partial-dollar prices with cents", () => {
    expect(formatCents(7950)).toBe("$79.50");
  });

  it("renders zero as free-tier pricing", () => {
    expect(formatCents(0)).toBe("$0");
  });
});

describe("formatInMarketTimezone", () => {
  it("renders a UTC instant in the market timezone, not the host timezone", () => {
    // 03:00 UTC on 2 Jan is still 1 Jan in America/Chicago (UTC-6).
    expect(formatInMarketTimezone("2026-01-02T03:00:00Z")).toBe("Jan 1, 2026");
  });
});

describe("zonedTimeToUtc", () => {
  it("uses the summer offset under daylight saving", () => {
    // Central Daylight Time is UTC-5. A sale entered as 8am in September must
    // not be stored as 8am UTC-6, which would show it at 9am.
    expect(zonedTimeToUtc("2026-09-14", "08:00").toISOString()).toBe("2026-09-14T13:00:00.000Z");
  });

  it("uses the winter offset outside it", () => {
    expect(zonedTimeToUtc("2026-01-17", "08:00").toISOString()).toBe("2026-01-17T14:00:00.000Z");
  });

  it("handles the day the clocks go forward", () => {
    // 2026-03-08: 2am becomes 3am in the US. 8am that morning is CDT.
    expect(zonedTimeToUtc("2026-03-08", "08:00").toISOString()).toBe("2026-03-08T13:00:00.000Z");
  });

  it("handles the day the clocks go back", () => {
    expect(zonedTimeToUtc("2026-11-01", "08:00").toISOString()).toBe("2026-11-01T14:00:00.000Z");
  });

  it("round-trips through the display formatter", () => {
    // The strongest form of the claim: what a poster typed is what a reader is
    // shown, whatever the season.
    for (const [date, time] of [
      ["2026-09-14", "08:00"],
      ["2026-01-17", "08:00"],
      ["2026-06-30", "14:30"],
      ["2026-12-05", "07:15"],
    ] as const) {
      const shown = formatInMarketTimezone(zonedTimeToUtc(date, time), {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      expect(shown).toBe(time);
    }
  });
});
