import { describe, expect, it } from "vitest";

import { cn, formatCents, formatInMarketTimezone } from "@/lib/utils";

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
