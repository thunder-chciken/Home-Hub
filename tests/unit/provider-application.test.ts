import { describe, expect, it } from "vitest";

import {
  credentialReviewSchema,
  credentialSchema,
  isOverclaimingLabel,
  providerDraftSchema,
  providerSubmissionSchema,
} from "@/lib/validation/provider-application";

function validDraft(overrides: Record<string, unknown> = {}) {
  return {
    publicName: "Example Plumbing",
    legalName: "Example Plumbing LLC",
    tagline: "Drains, water heaters and slab leaks",
    description:
      "We have been fixing drains and water heaters for eleven years and we answer the phone ourselves.",
    primaryContactName: "Sam Example",
    publicPhone: "(972) 555-0100",
    publicEmail: "hello@example.com",
    websiteUrl: "https://example.com",
    addressLine1: "1 Example Road",
    addressCity: "Dallas",
    addressState: "TX",
    addressZip: "75201",
    yearsInBusiness: 11,
    emergencyAvailable: true,
    financingAvailable: false,
    warrantyInformation: "One year on labour.",
    categorySlugs: ["plumbing"],
    marketIds: ["11111111-2222-4333-8444-555555555555"],
    paymentMethods: ["Cash", "Credit card"],
    agreementAccepted: "on",
    ...overrides,
  };
}

describe("draft schema", () => {
  it("saves a draft with almost nothing in it", () => {
    // The whole point of a draft: it holds half-finished work. A draft that
    // refuses to save is a draft in name only.
    const result = providerDraftSchema.safeParse({
      publicName: "Example Plumbing",
      categorySlugs: [],
      marketIds: [],
      paymentMethods: [],
    });
    expect(result.success).toBe(true);
  });

  it("still needs a business name to hang the draft on", () => {
    const result = providerDraftSchema.safeParse({
      publicName: "",
      categorySlugs: [],
      marketIds: [],
      paymentMethods: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed website rather than storing nonsense", () => {
    const result = providerDraftSchema.safeParse({
      publicName: "Example",
      websiteUrl: "not a url",
      categorySlugs: [],
      marketIds: [],
      paymentMethods: [],
    });
    expect(result.success).toBe(false);
  });
});

describe("submission schema", () => {
  it("accepts a complete application", () => {
    expect(providerSubmissionSchema.safeParse(validDraft()).success).toBe(true);
  });

  it("requires at least one category, because that is what routes requests", () => {
    const result = providerSubmissionSchema.safeParse(validDraft({ categorySlugs: [] }));
    expect(result.success).toBe(false);
  });

  it("requires at least one area served", () => {
    const result = providerSubmissionSchema.safeParse(validDraft({ marketIds: [] }));
    expect(result.success).toBe(false);
  });

  it("requires the provider agreement", () => {
    const result = providerSubmissionSchema.safeParse(validDraft({ agreementAccepted: false }));
    expect(result.success).toBe(false);
  });

  it("requires a description long enough to be worth reading", () => {
    const result = providerSubmissionSchema.safeParse(
      validDraft({ description: "We do plumbing" }),
    );
    expect(result.success).toBe(false);
  });

  it("requires a way for a homeowner to make contact", () => {
    const result = providerSubmissionSchema.safeParse(
      validDraft({ publicPhone: "", publicEmail: "" }),
    );
    expect(result.success).toBe(false);
  });

  it("accepts email alone, without a phone number", () => {
    const result = providerSubmissionSchema.safeParse(validDraft({ publicPhone: "" }));
    expect(result.success).toBe(true);
  });
});

describe("credential submission", () => {
  it("accepts a well-formed credential", () => {
    const result = credentialSchema.safeParse({
      credentialType: "insurance",
      name: "General liability certificate",
      identifier: "POL-123",
      issuingAuthority: "Example Insurance",
      issuedAt: "2026-01-01",
      expiresAt: "2027-06-30",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a credential type we do not recognise", () => {
    const result = credentialSchema.safeParse({
      credentialType: "background_check",
      name: "Background check",
    });
    expect(result.success).toBe(false);
  });
});

/**
 * The most important tests in this file.
 *
 * The public label is the one place the product makes a claim about a business.
 * Spec §29 is explicit that we must never say a provider is licensed, insured,
 * bonded, background-checked or verified unless the stored review status and
 * the wording support that exact statement — and we do not run those checks.
 */
describe("credential review wording", () => {
  it("accepts a label that describes the document that was read", () => {
    const result = credentialReviewSchema.safeParse({
      reviewStatus: "reviewed",
      publicLabel: "Insurance document reviewed through June 2027",
      reviewNotes: "",
    });
    expect(result.success).toBe(true);
  });

  it("refuses wording that claims verification we do not perform", () => {
    const overclaims = [
      "Verified provider",
      "Fully insured and licensed",
      "Background-checked technician",
      "Licensed and insured",
      "Certified by us",
      "Vetted contractor",
      "Guaranteed workmanship",
      "Endorsed by our team",
    ];

    for (const label of overclaims) {
      const result = credentialReviewSchema.safeParse({
        reviewStatus: "reviewed",
        publicLabel: label,
        reviewNotes: "",
      });
      expect(result.success, `"${label}" should be refused`).toBe(false);
      expect(isOverclaimingLabel(label), `"${label}" should be flagged`).toBe(true);
    }
  });

  it("refuses to mark a credential reviewed with no wording at all", () => {
    // A reviewed credential with no label is a review nobody can read.
    const result = credentialReviewSchema.safeParse({
      reviewStatus: "reviewed",
      publicLabel: "",
      reviewNotes: "Looks fine",
    });
    expect(result.success).toBe(false);
  });

  it("allows rejecting or expiring without any public wording", () => {
    for (const status of ["rejected", "expired", "not_provided", "submitted"] as const) {
      const result = credentialReviewSchema.safeParse({
        reviewStatus: status,
        publicLabel: "",
        reviewNotes: "",
      });
      expect(result.success, status).toBe(true);
    }
  });

  it("does not flag ordinary, accurate wording", () => {
    const fine = [
      "Insurance document reviewed through June 2027",
      "Licence number on file and reviewed",
      "Certification reviewed through March 2028",
      "Bond document reviewed",
    ];
    for (const label of fine) {
      expect(isOverclaimingLabel(label), label).toBe(false);
    }
  });
});
