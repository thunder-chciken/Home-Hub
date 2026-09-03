import { describe, expect, it } from "vitest";

import { ACTIVE_STATES, COVERAGE_LABEL, normalizeZip, stateName } from "@/lib/config/geography";

/**
 * Geography rules.
 *
 * ZIP resolution itself lives in the database (`zip_prefixes`), so that adding
 * a state is an INSERT rather than a deploy. What is left here is the pure
 * format helper and the labels used in copy — and an integration test asserts
 * those labels match the states actually marked active.
 */

describe("coverage", () => {
  it("operates in exactly Texas and Oklahoma", () => {
    expect(ACTIVE_STATES.map((state) => state.code).toSorted()).toEqual(["OK", "TX"]);
    expect(COVERAGE_LABEL).toBe("Texas and Oklahoma");
  });

  it("names states in full for copy", () => {
    expect(stateName("TX")).toBe("Texas");
    expect(stateName("OK")).toBe("Oklahoma");
  });
});

describe("normalizeZip", () => {
  it("accepts a bare five-digit ZIP", () => {
    expect(normalizeZip("75074")).toBe("75074");
  });

  it("accepts and trims ZIP+4", () => {
    expect(normalizeZip("75074-1234")).toBe("75074");
  });

  it("tolerates surrounding whitespace", () => {
    expect(normalizeZip("  74103 ")).toBe("74103");
  });

  it("rejects anything that is not a five-digit ZIP", () => {
    for (const input of ["", "7507", "750744", "abcde", "75074-12", "75 074"]) {
      expect(normalizeZip(input), input).toBeNull();
    }
  });

  it("does not decide coverage", () => {
    // Format only. Whether 90210 is somewhere we operate is a database
    // question, answered by `resolve_zip` — see tests/integration.
    expect(normalizeZip("90210")).toBe("90210");
  });
});
