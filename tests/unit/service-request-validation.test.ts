import { describe, expect, it } from "vitest";

import {
  SHARE_CONSENT_TEXT,
  SHARE_CONSENT_VERSION,
  serviceRequestSchema,
  STEP_FIELDS,
  TOTAL_STEPS,
} from "@/lib/validation/service-request";

/**
 * The schema the browser and the server both use. The database re-checks the
 * ZIP with its own trigger, proven in the integration suite.
 */
function validInput(overrides: Record<string, unknown> = {}) {
  return {
    categorySlug: "plumbing",
    title: "Slab leak suspected",
    description: "Water bill jumped and there is a warm patch on the kitchen floor.",
    addressLine1: "12 Example Street",
    marketId: "11111111-2222-4333-8444-555555555555",
    zipCode: "75074",
    neighborhood: "Downtown",
    urgency: "soon",
    preferredDate: "",
    contactName: "A Homeowner",
    contactEmail: "homeowner@example.com",
    contactPhone: "(972) 555-0100",
    preferredContact: "email",
    shareConsent: "on",
    website: "",
    ...overrides,
  };
}

describe("service request validation", () => {
  it("accepts a well-formed request", () => {
    const result = serviceRequestSchema.safeParse(validInput());
    expect(result.success).toBe(true);
  });

  describe("coverage enforcement", () => {
    it("accepts ZIPs across both states", () => {
      // Plano, Houston, Austin, El Paso, Oklahoma City, Tulsa.
      for (const zip of ["75074", "77002", "78701", "79901", "73102", "74103"]) {
        expect(serviceRequestSchema.safeParse(validInput({ zipCode: zip })).success, zip).toBe(
          true,
        );
      }
    });

    it("rejects ZIPs outside both states and names the coverage area", () => {
      for (const zip of ["90210", "10001", "72201", "64101"]) {
        const result = serviceRequestSchema.safeParse(validInput({ zipCode: zip }));
        expect(result.success, `${zip} should be rejected`).toBe(false);
        if (!result.success) {
          const message = result.error.issues.map((issue) => issue.message).join(" ");
          expect(message).toMatch(/Texas and Oklahoma/i);
        }
      }
    });

    it("normalises a ZIP+4 rather than rejecting it", () => {
      const result = serviceRequestSchema.safeParse(validInput({ zipCode: "75074-1234" }));
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.zipCode).toBe("75074");
    });

    it("requires an explicit market, because a ZIP alone does not locate a metro", () => {
      const input = validInput();
      delete (input as Record<string, unknown>).marketId;
      expect(serviceRequestSchema.safeParse(input).success).toBe(false);

      expect(serviceRequestSchema.safeParse(validInput({ marketId: "not-a-uuid" })).success).toBe(
        false,
      );
    });
  });

  describe("consent", () => {
    it("refuses a request with no sharing consent", () => {
      const result = serviceRequestSchema.safeParse(validInput({ shareConsent: false }));
      expect(result.success).toBe(false);
    });

    it("refuses a request where the consent box is simply absent", () => {
      const input = validInput();
      delete (input as Record<string, unknown>).shareConsent;
      expect(serviceRequestSchema.safeParse(input).success).toBe(false);
    });

    it("treats marketing consent as optional and independent", () => {
      const without = serviceRequestSchema.safeParse(validInput());
      const with_ = serviceRequestSchema.safeParse(validInput({ marketingConsent: "on" }));
      expect(without.success).toBe(true);
      expect(with_.success).toBe(true);
    });

    it("pins the consent wording to a version, so we can say what was agreed", () => {
      // Date plus revision: a same-day wording change must still be
      // distinguishable, or a stored record would point at text nobody agreed to.
      expect(SHARE_CONSENT_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}(-r\d+)?$/);
      expect(SHARE_CONSENT_TEXT).toMatch(/up to three/i);
      expect(SHARE_CONSENT_TEXT).toMatch(/address and contact details/i);
      expect(SHARE_CONSENT_TEXT).toMatch(/serving my area/i);
    });
  });

  describe("contact method", () => {
    it("requires a phone number when the homeowner wants to be called", () => {
      const result = serviceRequestSchema.safeParse(
        validInput({ preferredContact: "phone", contactPhone: "" }),
      );
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path.includes("contactPhone"))).toBe(true);
      }
    });

    it("requires a phone number for text as well", () => {
      const result = serviceRequestSchema.safeParse(
        validInput({ preferredContact: "text", contactPhone: "" }),
      );
      expect(result.success).toBe(false);
    });

    it("does not require a phone number for email contact", () => {
      const result = serviceRequestSchema.safeParse(
        validInput({ preferredContact: "email", contactPhone: "" }),
      );
      expect(result.success).toBe(true);
    });
  });

  describe("field limits", () => {
    it("rejects a title that is too short to be useful", () => {
      expect(serviceRequestSchema.safeParse(validInput({ title: "AC" })).success).toBe(false);
    });

    it("rejects a description with nothing in it", () => {
      expect(serviceRequestSchema.safeParse(validInput({ description: "broken" })).success).toBe(
        false,
      );
    });

    it("rejects an invalid email address", () => {
      expect(serviceRequestSchema.safeParse(validInput({ contactEmail: "nope" })).success).toBe(
        false,
      );
    });

    it("rejects a filled honeypot", () => {
      // A human never sees this field. Anything in it is automated.
      expect(
        serviceRequestSchema.safeParse(validInput({ website: "http://spam.example" })).success,
      ).toBe(false);
    });
  });

  describe("step configuration", () => {
    it("covers every step of the form", () => {
      expect(Object.keys(STEP_FIELDS)).toHaveLength(TOTAL_STEPS);
    });

    it("assigns each validated field to exactly one step", () => {
      const all = Object.values(STEP_FIELDS).flat();
      expect(new Set(all).size).toBe(all.length);
    });
  });
});
