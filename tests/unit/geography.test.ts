import { describe, expect, it } from "vitest";

import {
  ACTIVE_STATES,
  COVERAGE_LABEL,
  isServiceableZip,
  normalizeZip,
  stateName,
  zipState,
} from "@/lib/config/geography";

/**
 * Geography rules.
 *
 * `zipState` is a deliberate TypeScript mirror of the `zip_state()` SQL
 * function, so a person typing an out-of-region ZIP hears about it before
 * submitting. The database copy is the one that counts; these tests pin the
 * behaviour both are expected to share, and the integration suite asserts the
 * two actually agree.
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

describe("zipState", () => {
  it("resolves ordinary Texas ZIPs", () => {
    // Plano, Houston, San Antonio, Austin, Lubbock, El Paso.
    for (const zip of ["75074", "77002", "78205", "78701", "79401", "79901"]) {
      expect(zipState(zip), zip).toBe("TX");
    }
  });

  it("resolves ordinary Oklahoma ZIPs", () => {
    // Oklahoma City, Tulsa, Norman, Lawton, Enid.
    for (const zip of ["73102", "74103", "73019", "73501", "73701"]) {
      expect(zipState(zip), zip).toBe("OK");
    }
  });

  it("handles the El Paso block, which sits far outside the main Texas range", () => {
    expect(zipState("88510")).toBe("TX");
    expect(zipState("88595")).toBe("TX");
  });

  it("handles the two Austin ZIPs that sit inside Oklahoma's numeric range", () => {
    // 73301 and 73344 are Texas despite being numerically among Oklahoma's.
    // Checking Texas ranges first is what makes this come out right.
    expect(zipState("73301")).toBe("TX");
    expect(zipState("73344")).toBe("TX");
    // ...and the neighbours are still Oklahoma.
    expect(zipState("73300")).toBeNull();
    expect(zipState("73102")).toBe("OK");
  });

  it("rejects ZIPs outside both states", () => {
    // Beverly Hills, Manhattan, Chicago, Denver, Little Rock, Kansas City.
    for (const zip of ["90210", "10001", "60601", "80202", "72201", "64101"]) {
      expect(zipState(zip), zip).toBeNull();
    }
  });

  it("rejects anything that is not a five-digit ZIP", () => {
    for (const input of ["", "7507", "750744", "abcde", "75074-12", "75 074"]) {
      expect(zipState(input), input).toBeNull();
    }
  });

  it("accepts ZIP+4 and normalises it", () => {
    expect(normalizeZip("75074-1234")).toBe("75074");
    expect(zipState("75074-1234")).toBe("TX");
  });

  it("tolerates surrounding whitespace", () => {
    expect(zipState("  74103 ")).toBe("OK");
  });
});

describe("isServiceableZip", () => {
  it("accepts ZIPs in active states", () => {
    expect(isServiceableZip("75074")).toBe(true);
    expect(isServiceableZip("74103")).toBe(true);
  });

  it("rejects everything else", () => {
    expect(isServiceableZip("90210")).toBe(false);
    expect(isServiceableZip("nonsense")).toBe(false);
  });
});
