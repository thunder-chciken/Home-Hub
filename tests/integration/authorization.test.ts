import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  adminClient,
  anonymousClient,
  createTestUser,
  deleteTestUsers,
  runId,
  supabaseConfigured,
  type TestUser,
} from "./support/supabase";

/**
 * The authorization boundaries required by spec §13, proven against the real
 * database through the same PostgREST + JWT path the browser uses.
 *
 * These are the tests that would catch a policy regression before it leaked a
 * homeowner's address. If they are skipped, that guarantee is not being made.
 */

const describeIfConfigured = supabaseConfigured ? describe : describe.skip;

describeIfConfigured("authorization boundaries", () => {
  const admin = supabaseConfigured ? adminClient() : (null as unknown as SupabaseClient);
  const anon = supabaseConfigured ? anonymousClient() : (null as unknown as SupabaseClient);
  const suffix = runId();

  let homeownerA: TestUser;
  let homeownerB: TestUser;
  let memberOfX: TestUser;
  let memberOfY: TestUser;
  let adminUser: TestUser;

  let providerX = "";
  let providerY = "";
  /** Still awaiting review — the only state in which self-approval is meaningful. */
  let providerPending = "";
  let categoryId = "";
  let marketId = "";
  let requestId = "";
  let credentialId = "";

  const createdProviderIds: string[] = [];

  beforeAll(async () => {
    homeownerA = await createTestUser(admin, "owner-a", suffix);
    homeownerB = await createTestUser(admin, "owner-b", suffix);
    memberOfX = await createTestUser(admin, "member-x", suffix);
    memberOfY = await createTestUser(admin, "member-y", suffix);
    adminUser = await createTestUser(admin, "admin", suffix);

    await admin.from("profiles").update({ role: "admin" }).eq("id", adminUser.id);
    await admin
      .from("profiles")
      .update({ role: "provider_member" })
      .in("id", [memberOfX.id, memberOfY.id]);

    const { data: category } = await admin
      .from("service_categories")
      .select("id")
      .eq("slug", "plumbing")
      .single();
    categoryId = category!.id;

    const { data: market } = await admin
      .from("markets")
      .select("id")
      .eq("slug", "dallas-fort-worth")
      .single();
    marketId = market!.id;

    // Two approved, published providers with different owners.
    for (const [label, member] of [
      ["x", memberOfX],
      ["y", memberOfY],
    ] as const) {
      const { data: provider, error } = await admin
        .from("providers")
        .insert({
          slug: `test-provider-${label}-${suffix}`,
          legal_name: `Test Provider ${label.toUpperCase()} (integration fixture)`,
          public_name: `Test Provider ${label.toUpperCase()} — integration fixture`,
          primary_contact_name: "Fixture Contact",
          address_line1: "1 Private Fixture Road",
          address_city: "Dallas",
          address_state: "TX",
          address_zip: "75074",
          application_status: "approved",
          publication_status: "published",
        })
        .select("id")
        .single();
      if (error) throw new Error(`fixture provider ${label}: ${error.message}`);

      const id = provider!.id as string;
      createdProviderIds.push(id);
      if (label === "x") providerX = id;
      else providerY = id;

      await admin.from("provider_members").insert({
        provider_id: id,
        user_id: member.id,
        member_role: "owner",
      });
      await admin.from("provider_services").insert({ provider_id: id, category_id: categoryId });
      await admin.from("provider_service_areas").insert({ provider_id: id, zip_code: "75074" });
      await admin.from("provider_markets").insert({ provider_id: id, market_id: marketId });
    }

    // A third provider still in the review queue, owned by the same member as
    // provider X. Self-approval can only be tested against a provider that is
    // not already approved: updating `approved` to `approved` changes nothing,
    // so the guard has nothing to refuse.
    const { data: pending, error: pendingError } = await admin
      .from("providers")
      .insert({
        slug: `test-provider-pending-${suffix}`,
        legal_name: "Test Provider Pending (integration fixture)",
        public_name: "Test Provider Pending — integration fixture",
        primary_contact_name: "Fixture Contact",
        application_status: "pending_review",
        publication_status: "draft",
      })
      .select("id")
      .single();
    if (pendingError) throw new Error(`fixture pending provider: ${pendingError.message}`);
    providerPending = pending!.id;
    createdProviderIds.push(providerPending);
    await admin.from("provider_members").insert({
      provider_id: providerPending,
      user_id: memberOfX.id,
      member_role: "owner",
    });

    // A private credential document belonging to provider X.
    const { data: credential } = await admin
      .from("provider_credentials")
      .insert({
        provider_id: providerX,
        credential_type: "insurance",
        name: "Fixture certificate",
        identifier: "SECRET-POLICY-NUMBER",
        document_path: `${providerX}/secret-document.pdf`,
        review_status: "reviewed",
        public_label: "Insurance document reviewed through June 2027",
        expires_at: "2027-06-30",
      })
      .select("id")
      .single();
    credentialId = credential!.id;

    // Homeowner A's request, assigned to provider X only.
    const { data: request, error: requestError } = await admin
      .from("service_requests")
      .insert({
        homeowner_id: homeownerA.id,
        category_id: categoryId,
        title: "Integration fixture request",
        description: "Fixture",
        address_line1: "12 Private Fixture Lane",
        market_id: marketId,
        zip_code: "75074",
        contact_name: "Fixture Homeowner",
        contact_email: `test-owner-a-${suffix}@example.com`,
        contact_phone: "(972) 555-0100",
        share_consent_at: new Date().toISOString(),
        share_consent_version: "test",
        status: "matched",
      })
      .select("id")
      .single();
    if (requestError) throw new Error(`fixture request: ${requestError.message}`);
    requestId = request!.id;

    await admin.from("lead_assignments").insert({
      request_id: requestId,
      provider_id: providerX,
      assigned_by: adminUser.id,
      assignment_reason: "integration fixture",
    });
  });

  afterAll(async () => {
    if (!supabaseConfigured) return;
    await admin.from("service_requests").delete().eq("id", requestId);
    await admin.from("providers").delete().in("id", createdProviderIds);
    await deleteTestUsers(admin, [homeownerA, homeownerB, memberOfX, memberOfY, adminUser]);
  });

  // ---------------------------------------------------------------------------
  // "A provider cannot read unassigned service requests."
  // ---------------------------------------------------------------------------

  describe("service request access", () => {
    it("lets the assigned provider read the request", async () => {
      const { data } = await memberOfX.client
        .from("service_requests")
        .select("id, address_line1")
        .eq("id", requestId);
      expect(data).toHaveLength(1);
      expect(data![0]!.address_line1).toBe("12 Private Fixture Lane");
    });

    it("does NOT let an unassigned provider read the request", async () => {
      const { data, error } = await memberOfY.client
        .from("service_requests")
        .select("id")
        .eq("id", requestId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it("does NOT let an unassigned provider see the request in a bare listing", async () => {
      // The nastier version of the same question: no filter, so a broken policy
      // would hand over the entire queue rather than one row.
      const { data } = await memberOfY.client.from("service_requests").select("id");
      expect(data?.map((row) => row.id)).not.toContain(requestId);
    });

    it("lets the owning homeowner read their own request", async () => {
      const { data } = await homeownerA.client
        .from("service_requests")
        .select("id")
        .eq("id", requestId);
      expect(data).toHaveLength(1);
    });

    it("does NOT let another homeowner read it", async () => {
      const { data } = await homeownerB.client
        .from("service_requests")
        .select("id")
        .eq("id", requestId);
      expect(data).toEqual([]);
    });

    it("does NOT expose any service request to an anonymous visitor", async () => {
      const { data } = await anon.from("service_requests").select("id");
      expect(data).toEqual([]);
    });

    it("lets an administrator read it", async () => {
      const { data } = await adminUser.client
        .from("service_requests")
        .select("id")
        .eq("id", requestId);
      expect(data).toHaveLength(1);
    });
  });

  // ---------------------------------------------------------------------------
  // "The public cannot access exact private addresses or credential documents."
  // ---------------------------------------------------------------------------

  describe("private columns", () => {
    it("returns no rows from the providers base table for an anonymous visitor", async () => {
      const { data } = await anon.from("providers").select("id, legal_name, address_line1");
      expect(data).toEqual([]);
    });

    it("serves published providers through the public view without private columns", async () => {
      const { data, error } = await anon.from("public_providers").select("*").eq("id", providerX);
      expect(error).toBeNull();
      expect(data).toHaveLength(1);

      const columns = Object.keys(data![0]!);
      for (const forbidden of [
        "legal_name",
        "address_line1",
        "address_line2",
        "address_zip",
        "application_status",
        "publication_status",
        "approved_by",
      ]) {
        expect(columns, `public_providers must not expose ${forbidden}`).not.toContain(forbidden);
      }
    });

    it("does NOT let anyone outside the business read credential rows", async () => {
      for (const client of [anon, homeownerA.client, memberOfY.client]) {
        const { data } = await client
          .from("provider_credentials")
          .select("id")
          .eq("id", credentialId);
        expect(data).toEqual([]);
      }
    });

    it("lets the owning provider and an admin read their own credential", async () => {
      for (const client of [memberOfX.client, adminUser.client]) {
        const { data } = await client
          .from("provider_credentials")
          .select("id")
          .eq("id", credentialId);
        expect(data).toHaveLength(1);
      }
    });

    it("exposes only the reviewed sentence publicly, never the document or identifier", async () => {
      const { data } = await anon
        .from("public_provider_credentials")
        .select("*")
        .eq("provider_id", providerX);
      expect(data).toHaveLength(1);

      const columns = Object.keys(data![0]!);
      expect(columns).toContain("public_label");
      for (const forbidden of ["document_path", "identifier", "review_notes", "reviewed_by"]) {
        expect(columns, `must not expose ${forbidden}`).not.toContain(forbidden);
      }
      expect(data![0]!.public_label).toMatch(/reviewed/i);
      expect(data![0]!.public_label).not.toMatch(/\bverified\b/i);
    });

    it("does NOT let a provider read another provider's credential documents from storage", async () => {
      const { error } = await memberOfY.client.storage
        .from("provider-credentials")
        .download(`${providerX}/secret-document.pdf`);
      expect(error).not.toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // "A provider cannot approve itself or activate its own sponsored placement."
  // ---------------------------------------------------------------------------

  describe("privilege escalation", () => {
    it("does NOT let a provider approve itself", async () => {
      const { error } = await memberOfX.client
        .from("providers")
        .update({ application_status: "approved" })
        .eq("id", providerPending);
      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/administrator/i);

      const { data } = await admin
        .from("providers")
        .select("application_status")
        .eq("id", providerPending)
        .single();
      expect(data!.application_status).toBe("pending_review");
    });

    it("does NOT let a provider publish itself", async () => {
      const { error } = await memberOfX.client
        .from("providers")
        .update({ publication_status: "published" })
        .eq("id", providerPending);
      expect(error).not.toBeNull();

      const { data } = await admin
        .from("providers")
        .select("publication_status")
        .eq("id", providerPending)
        .single();
      expect(data!.publication_status).toBe("draft");
    });

    it("does NOT let a provider lift its own suspension", async () => {
      await admin
        .from("providers")
        .update({ suspended_at: new Date().toISOString(), suspension_reason: "fixture" })
        .eq("id", providerPending);

      const { error } = await memberOfX.client
        .from("providers")
        .update({ suspended_at: null, suspension_reason: null })
        .eq("id", providerPending);
      expect(error).not.toBeNull();
    });

    it("does let a provider edit its own ordinary profile fields", async () => {
      const { error } = await memberOfX.client
        .from("providers")
        .update({ description: "Updated by the owning member." })
        .eq("id", providerX);
      expect(error).toBeNull();
    });

    it("does NOT let a provider create its own sponsored placement", async () => {
      const { error } = await memberOfX.client.from("sponsored_placements").insert({
        provider_id: providerX,
        category_id: categoryId,
        market_id: marketId,
        display_order: 2,
        status: "active",
      });
      expect(error).not.toBeNull();
    });

    it("does NOT let a provider write its own credential review status", async () => {
      const { error } = await memberOfX.client
        .from("provider_credentials")
        .update({ public_label: "Fully verified and background checked" })
        .eq("id", credentialId);
      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/administrator/i);
    });

    it("does NOT let a user promote themselves to administrator", async () => {
      const { error } = await homeownerB.client
        .from("profiles")
        .update({ role: "admin" })
        .eq("id", homeownerB.id);
      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/administrator/i);

      const { data } = await admin.from("profiles").select("role").eq("id", homeownerB.id).single();
      expect(data!.role).toBe("homeowner");
    });

    it("does NOT let a user add themselves to another business", async () => {
      const { error } = await homeownerB.client.from("provider_members").insert({
        provider_id: providerX,
        user_id: homeownerB.id,
        member_role: "owner",
      });
      expect(error).not.toBeNull();
    });

    it("does NOT let a provider reassign its own lead to a different business", async () => {
      const { error } = await memberOfX.client
        .from("lead_assignments")
        .update({ provider_id: providerY })
        .eq("request_id", requestId);
      expect(error).not.toBeNull();
    });

    it("does let a provider progress its own lead", async () => {
      const { error } = await memberOfX.client
        .from("lead_assignments")
        .update({ status: "accepted", responded_at: new Date().toISOString() })
        .eq("request_id", requestId)
        .eq("provider_id", providerX);
      expect(error).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // "Non-admin users cannot access moderation queues."
  // ---------------------------------------------------------------------------

  describe("moderation queues", () => {
    it("does NOT let a non-admin read the audit log", async () => {
      for (const client of [anon, homeownerA.client, memberOfX.client]) {
        const { data } = await client.from("audit_logs").select("id");
        expect(data ?? []).toEqual([]);
      }
    });

    it("does NOT let a non-admin read other people's reports", async () => {
      await admin.from("reports").insert({
        subject_type: "provider",
        subject_id: providerX,
        reason: "integration fixture",
      });
      const { data } = await homeownerA.client.from("reports").select("id");
      expect(data).toEqual([]);
    });

    it("does NOT let a non-admin read ad events", async () => {
      const { data } = await memberOfX.client.from("ad_events").select("id");
      expect(data ?? []).toEqual([]);
    });

    it("does NOT let a non-admin read another user's profile", async () => {
      const { data } = await homeownerB.client
        .from("profiles")
        .select("id, email")
        .eq("id", homeownerA.id);
      expect(data).toEqual([]);
    });

    it("does NOT let anyone read verification tokens or webhook events", async () => {
      for (const table of ["verification_tokens", "stripe_webhook_events"]) {
        const { data, error } = await adminUser.client.from(table).select("id");
        // Either denied outright or returning nothing; never actual rows.
        expect(error !== null || (data ?? []).length === 0).toBe(true);
      }
    });
  });

  // ---------------------------------------------------------------------------
  // Business rules that must hold regardless of who is asking
  // ---------------------------------------------------------------------------

  describe("business rules", () => {
    it("refuses a fourth active provider on one request", async () => {
      const extraIds: string[] = [];
      for (let i = 0; i < 3; i += 1) {
        const { data } = await admin
          .from("providers")
          .insert({
            slug: `test-extra-${i}-${suffix}`,
            legal_name: `Extra ${i}`,
            public_name: `Extra ${i}`,
            primary_contact_name: "Fixture",
            application_status: "approved",
            publication_status: "published",
          })
          .select("id")
          .single();
        extraIds.push(data!.id);
        createdProviderIds.push(data!.id);
        await admin.from("provider_markets").insert({ provider_id: data!.id, market_id: marketId });
      }

      // Slots two and three fill normally (provider X already holds one).
      for (const id of extraIds.slice(0, 2)) {
        const { error } = await admin
          .from("lead_assignments")
          .insert({ request_id: requestId, provider_id: id });
        expect(error).toBeNull();
      }

      // The fourth is refused by the trigger, even for the service role.
      const { error } = await admin
        .from("lead_assignments")
        .insert({ request_id: requestId, provider_id: extraIds[2]! });
      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/more than three/i);
    });

    it("refuses a review with no completed, assigned request behind it", async () => {
      const { error } = await admin.from("reviews").insert({
        request_id: requestId,
        provider_id: providerY,
        homeowner_id: homeownerA.id,
        rating: 5,
      });
      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/completed request/i);
    });

    it("refuses a service request outside the states we serve", async () => {
      const { error } = await admin.from("service_requests").insert({
        homeowner_id: homeownerA.id,
        category_id: categoryId,
        title: "Out of area",
        description: "Fixture",
        market_id: marketId,
        zip_code: "90210",
        contact_name: "Fixture",
        contact_email: "out-of-area@example.com",
      });
      expect(error).not.toBeNull();
      expect(error!.message).toMatch(
        /outside the states we serve|is in .* but the chosen location/i,
      );
    });

    it("refuses a sponsored placement for a category the provider does not offer", async () => {
      const { data: other } = await admin
        .from("service_categories")
        .select("id")
        .eq("slug", "roofing")
        .single();

      const { error } = await admin.from("sponsored_placements").insert({
        provider_id: providerX,
        category_id: other!.id,
        market_id: marketId,
        display_order: 1,
        status: "active",
      });
      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/does not offer/i);
    });
  });
});
