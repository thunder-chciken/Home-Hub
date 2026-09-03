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
 * The service-request workflow, end to end against the real database.
 *
 * The privacy question this milestone turns on: a provider must see a request
 * only while it holds an assignment, and must never see the queue. That is
 * asserted here through the same session-bound path the dashboard uses.
 */

const describeIfConfigured = supabaseConfigured ? describe : describe.skip;

describeIfConfigured("service request workflow", () => {
  const admin = supabaseConfigured ? adminClient() : (null as unknown as SupabaseClient);
  const anon = supabaseConfigured ? anonymousClient() : (null as unknown as SupabaseClient);
  const suffix = runId();

  let homeowner: TestUser;
  let assignedMember: TestUser;
  let otherMember: TestUser;

  let assignedProvider = "";
  let categoryId = "";
  let marketId = "";
  let requestId = "";

  const providerIds: string[] = [];
  const requestIds: string[] = [];

  beforeAll(async () => {
    homeowner = await createTestUser(admin, "req-owner", suffix);
    assignedMember = await createTestUser(admin, "req-member-in", suffix);
    otherMember = await createTestUser(admin, "req-member-out", suffix);

    await admin
      .from("profiles")
      .update({ role: "provider_member" })
      .in("id", [assignedMember.id, otherMember.id]);

    const { data: category } = await admin
      .from("service_categories")
      .select("id")
      .eq("slug", "electrical")
      .single();
    categoryId = category!.id;

    // Every location-bearing record now needs a market: the ZIP proves the
    // state, the market is the area membership test.
    const { data: market } = await admin
      .from("markets")
      .select("id")
      .eq("slug", "dallas-fort-worth")
      .single();
    marketId = market!.id;

    for (const [label, member] of [
      ["in", assignedMember],
      ["out", otherMember],
    ] as const) {
      const { data: provider } = await admin
        .from("providers")
        .insert({
          slug: `req-provider-${label}-${suffix}`,
          legal_name: `Request fixture ${label}`,
          public_name: `Request fixture ${label}`,
          primary_contact_name: "Fixture",
          application_status: "approved",
          publication_status: "published",
          years_in_business: 5,
        })
        .select("id")
        .single();

      const id = provider!.id as string;
      providerIds.push(id);
      if (label === "in") assignedProvider = id;

      await admin
        .from("provider_members")
        .insert({ provider_id: id, user_id: member.id, member_role: "owner" });
      await admin.from("provider_services").insert({ provider_id: id, category_id: categoryId });
      await admin.from("provider_service_areas").insert({ provider_id: id, zip_code: "75025" });
      await admin.from("provider_markets").insert({ provider_id: id, market_id: marketId });
    }

    const { data: request, error } = await admin
      .from("service_requests")
      .insert({
        homeowner_id: homeowner.id,
        category_id: categoryId,
        title: "Panel upgrade for EV charger",
        description: "Need the service upgraded before a charger goes in.",
        address_line1: "77 Confidential Way",
        market_id: marketId,
        zip_code: "75025",
        contact_name: "Request Fixture Owner",
        contact_email: `req-owner-${suffix}@example.com`,
        contact_phone: "(972) 555-0111",
        preferred_contact: "phone",
        share_consent_at: new Date().toISOString(),
        share_consent_version: "test",
        status: "approved",
        verified_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (error) throw new Error(`fixture request: ${error.message}`);
    requestId = request!.id;
    requestIds.push(requestId);
  });

  afterAll(async () => {
    if (!supabaseConfigured) return;
    await admin.from("service_requests").delete().in("id", requestIds);
    await admin.from("providers").delete().in("id", providerIds);
    await deleteTestUsers(admin, [homeowner, assignedMember, otherMember]);
  });

  describe("before any assignment", () => {
    it("shows the request to its homeowner", async () => {
      const { data } = await homeowner.client
        .from("service_requests")
        .select("id, address_line1")
        .eq("id", requestId);
      expect(data).toHaveLength(1);
      expect(data![0]!.address_line1).toBe("77 Confidential Way");
    });

    it("hides it from every provider, including eligible ones", async () => {
      // Both fixture providers are approved, offer the category and serve the
      // ZIP. Eligibility is not access — only an assignment is.
      for (const member of [assignedMember, otherMember]) {
        const { data } = await member.client.from("service_requests").select("id");
        expect(data?.map((row) => row.id)).not.toContain(requestId);
      }
    });

    it("hides it from anonymous visitors", async () => {
      const { data } = await anon.from("service_requests").select("id").eq("id", requestId);
      expect(data).toEqual([]);
    });
  });

  describe("after assignment", () => {
    beforeAll(async () => {
      const { error } = await admin.from("lead_assignments").insert({
        request_id: requestId,
        provider_id: assignedProvider,
        assignment_reason: "Offers this category; serves 75025",
      });
      expect(error).toBeNull();
    });

    it("reveals the request — and the private address — to the assigned provider", async () => {
      const { data } = await assignedMember.client
        .from("service_requests")
        .select("id, address_line1, contact_phone")
        .eq("id", requestId);

      expect(data).toHaveLength(1);
      expect(data![0]!.address_line1).toBe("77 Confidential Way");
      expect(data![0]!.contact_phone).toBe("(972) 555-0111");
    });

    it("still hides it from the provider that was not assigned", async () => {
      const { data } = await otherMember.client
        .from("service_requests")
        .select("id")
        .eq("id", requestId);
      expect(data).toEqual([]);
    });

    it("lets the homeowner see who received it and why", async () => {
      const { data } = await homeowner.client
        .from("lead_assignments")
        .select("provider_id, assignment_reason")
        .eq("request_id", requestId);

      expect(data).toHaveLength(1);
      expect(data![0]!.assignment_reason).toMatch(/serves/i);
    });

    it("lets the assigned provider progress its own lead", async () => {
      const { data, error } = await assignedMember.client
        .from("lead_assignments")
        .update({ status: "accepted", responded_at: new Date().toISOString() })
        .eq("request_id", requestId)
        .select("id");

      expect(error).toBeNull();
      expect(data).toHaveLength(1);
    });

    it("does NOT let the other provider touch that lead", async () => {
      const { data } = await otherMember.client
        .from("lead_assignments")
        .update({ status: "won" })
        .eq("request_id", requestId)
        .select("id");

      // RLS denies by matching no row rather than by erroring, which is exactly
      // why the provider action reports "not yours" on an empty result.
      expect(data ?? []).toEqual([]);
    });
  });

  describe("revoking access", () => {
    it("cuts the provider off the moment the assignment is removed", async () => {
      const { data: before } = await assignedMember.client
        .from("service_requests")
        .select("id")
        .eq("id", requestId);
      expect(before).toHaveLength(1);

      const { error } = await admin
        .from("lead_assignments")
        .delete()
        .eq("request_id", requestId)
        .eq("provider_id", assignedProvider);
      expect(error).toBeNull();

      const { data: after } = await assignedMember.client
        .from("service_requests")
        .select("id")
        .eq("id", requestId);
      expect(after).toEqual([]);
    });
  });

  describe("the three-provider cap", () => {
    it("refuses a fourth active provider, and the fourth gains no access", async () => {
      const extra: string[] = [];
      const extraMembers: TestUser[] = [];

      for (let i = 0; i < 4; i += 1) {
        const { data: provider } = await admin
          .from("providers")
          .insert({
            slug: `req-cap-${i}-${suffix}`,
            legal_name: `Cap fixture ${i}`,
            public_name: `Cap fixture ${i}`,
            primary_contact_name: "Fixture",
            application_status: "approved",
            publication_status: "published",
          })
          .select("id")
          .single();
        extra.push(provider!.id);
        providerIds.push(provider!.id);
        await admin
          .from("provider_markets")
          .insert({ provider_id: provider!.id, market_id: marketId });
      }

      for (let i = 0; i < 3; i += 1) {
        const { error } = await admin
          .from("lead_assignments")
          .insert({ request_id: requestId, provider_id: extra[i]! });
        expect(error, `slot ${i + 1} should be free`).toBeNull();
      }

      const { error: refused } = await admin
        .from("lead_assignments")
        .insert({ request_id: requestId, provider_id: extra[3]! });
      expect(refused).not.toBeNull();
      expect(refused!.message).toMatch(/more than three/i);

      // And the refusal is real, not cosmetic: a member of that fourth business
      // can see nothing.
      const fourthMember = await createTestUser(admin, `cap-member`, `${suffix}x`);
      extraMembers.push(fourthMember);
      await admin
        .from("provider_members")
        .insert({ provider_id: extra[3]!, user_id: fourthMember.id, member_role: "owner" });

      const { data } = await fourthMember.client
        .from("service_requests")
        .select("id")
        .eq("id", requestId);
      expect(data).toEqual([]);

      await deleteTestUsers(admin, extraMembers);
    });

    it("frees a slot when a provider declines", async () => {
      const { data: active } = await admin
        .from("lead_assignments")
        .select("id, provider_id")
        .eq("request_id", requestId)
        .in("status", ["assigned", "viewed", "accepted", "contacted", "won"]);
      expect(active?.length).toBe(3);

      await admin.from("lead_assignments").update({ status: "declined" }).eq("id", active![0]!.id);

      // A replacement now fits, because declining released the slot.
      const { data: replacement } = await admin
        .from("providers")
        .insert({
          slug: `req-replacement-${suffix}`,
          legal_name: "Replacement fixture",
          public_name: "Replacement fixture",
          primary_contact_name: "Fixture",
          application_status: "approved",
          publication_status: "published",
        })
        .select("id")
        .single();
      providerIds.push(replacement!.id);
      await admin
        .from("provider_markets")
        .insert({ provider_id: replacement!.id, market_id: marketId });

      const { error } = await admin
        .from("lead_assignments")
        .insert({ request_id: requestId, provider_id: replacement!.id });
      expect(error).toBeNull();
    });
  });

  describe("verification tokens", () => {
    it("keeps only a hash, never the token itself", async () => {
      const { data } = await admin.from("verification_tokens").select("*").limit(1);
      if (!data?.length) return;

      const columns = Object.keys(data[0]!);
      expect(columns).toContain("token_hash");
      expect(columns).not.toContain("token");
      // SHA-256 hex.
      expect(String(data[0]!.token_hash)).toMatch(/^[0-9a-f]{64}$/);
    });

    it("is unreachable for anonymous visitors and signed-in users alike", async () => {
      for (const client of [anon, homeowner.client, assignedMember.client]) {
        const { data, error } = await client.from("verification_tokens").select("id");
        expect(error !== null || (data ?? []).length === 0).toBe(true);
      }
    });
  });
});
