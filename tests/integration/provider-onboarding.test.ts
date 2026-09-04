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
 * Provider onboarding boundaries.
 *
 * The milestone turns on two things: an applicant must be able to submit their
 * own application, and must not be able to approve or publish it. Those pull in
 * opposite directions through the same trigger, so both are asserted here.
 */

const describeIfConfigured = supabaseConfigured ? describe : describe.skip;

describeIfConfigured("provider onboarding", () => {
  const admin = supabaseConfigured ? adminClient() : (null as unknown as SupabaseClient);
  const anon = supabaseConfigured ? anonymousClient() : (null as unknown as SupabaseClient);
  const suffix = runId();

  let owner: TestUser;
  let outsider: TestUser;
  let adminUser: TestUser;
  let providerId = "";
  let marketId = "";
  let categoryId = "";

  const providerIds: string[] = [];

  beforeAll(async () => {
    owner = await createTestUser(admin, "onb-owner", suffix);
    outsider = await createTestUser(admin, "onb-outsider", suffix);
    adminUser = await createTestUser(admin, "onb-admin", suffix);

    await admin.from("profiles").update({ role: "admin" }).eq("id", adminUser.id);
    await admin.from("profiles").update({ role: "provider_member" }).eq("id", owner.id);

    const { data: market } = await admin.from("markets").select("id").eq("slug", "austin").single();
    marketId = market!.id;

    const { data: category } = await admin
      .from("service_categories")
      .select("id")
      .eq("slug", "painting")
      .single();
    categoryId = category!.id;

    const { data: provider } = await admin
      .from("providers")
      .insert({
        slug: `onboarding-fixture-${suffix}`,
        legal_name: "Onboarding fixture LLC",
        public_name: "Onboarding fixture",
        primary_contact_name: "Fixture Owner",
        description: "A fixture business used to exercise the onboarding boundaries end to end.",
        public_email: `onb-owner-${suffix}@example.com`,
        application_status: "draft",
        publication_status: "draft",
      })
      .select("id")
      .single();

    providerId = provider!.id;
    providerIds.push(providerId);

    await admin
      .from("provider_members")
      .insert({ provider_id: providerId, user_id: owner.id, member_role: "owner" });
    await admin
      .from("provider_services")
      .insert({ provider_id: providerId, category_id: categoryId });
    await admin.from("provider_markets").insert({ provider_id: providerId, market_id: marketId });
  });

  afterAll(async () => {
    if (!supabaseConfigured) return;
    await admin.from("providers").delete().in("id", providerIds);
    await deleteTestUsers(admin, [owner, outsider, adminUser]);
  });

  describe("the application", () => {
    it("lets the owner edit their own draft", async () => {
      const { data, error } = await owner.client
        .from("providers")
        .update({ tagline: "Interior and exterior painting" })
        .eq("id", providerId)
        .select("id");

      expect(error).toBeNull();
      expect(data).toHaveLength(1);
    });

    it("does NOT let anyone else edit it", async () => {
      const { data } = await outsider.client
        .from("providers")
        .update({ tagline: "Hijacked" })
        .eq("id", providerId)
        .select("id");

      expect(data ?? []).toEqual([]);
    });

    it("hides an unsubmitted draft from the public directory", async () => {
      const { data } = await anon
        .from("public_provider_directory")
        .select("id")
        .eq("id", providerId);
      expect(data).toEqual([]);
    });

    it("lets the owner submit it for review", async () => {
      const { data, error } = await owner.client
        .from("providers")
        .update({ application_status: "pending_review" })
        .eq("id", providerId)
        .select("id, submitted_at");

      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      // Stamped by trigger, so the queue can order by it honestly.
      expect(data![0]!.submitted_at).toBeTruthy();
    });

    it("does NOT let the owner approve it", async () => {
      const { error } = await owner.client
        .from("providers")
        .update({ application_status: "approved" })
        .eq("id", providerId);

      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/administrator/i);

      const { data } = await admin
        .from("providers")
        .select("application_status")
        .eq("id", providerId)
        .single();
      expect(data!.application_status).toBe("pending_review");
    });

    it("does NOT let the owner publish it", async () => {
      const { error } = await owner.client
        .from("providers")
        .update({ publication_status: "published" })
        .eq("id", providerId);

      expect(error).not.toBeNull();
    });

    it("does NOT let the owner pull it back out of review", async () => {
      // The reverse edge is closed too: an application must not change under a
      // reviewer while they are looking at it.
      const { error } = await owner.client
        .from("providers")
        .update({ application_status: "draft" })
        .eq("id", providerId);

      expect(error).not.toBeNull();
    });

    it("refuses publication of an unapproved business even for the service role", async () => {
      // The check constraint, not the application, is the guarantee.
      const { error } = await admin
        .from("providers")
        .update({ publication_status: "published" })
        .eq("id", providerId);

      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/published_requires_approval/i);
    });
  });

  describe("credentials", () => {
    let credentialId = "";

    it("lets the owner submit a credential, but not its review state", async () => {
      const { data, error } = await owner.client
        .from("provider_credentials")
        .insert({
          provider_id: providerId,
          credential_type: "insurance",
          name: "General liability certificate",
          identifier: "SECRET-POLICY",
          expires_at: "2027-06-30",
          review_status: "submitted",
        })
        .select("id")
        .single();

      expect(error).toBeNull();
      credentialId = data!.id;

      // Writing their own review status or public label is refused.
      const { error: escalation } = await owner.client
        .from("provider_credentials")
        .update({ review_status: "reviewed", public_label: "Fully insured and verified" })
        .eq("id", credentialId);

      expect(escalation).not.toBeNull();
      expect(escalation!.message).toMatch(/administrator/i);
    });

    it("keeps an unreviewed credential out of every public surface", async () => {
      const { data: view } = await anon
        .from("public_provider_credentials")
        .select("provider_id")
        .eq("provider_id", providerId);
      expect(view).toEqual([]);

      const { data: table } = await anon
        .from("provider_credentials")
        .select("id")
        .eq("id", credentialId);
      expect(table).toEqual([]);
    });

    it("never exposes the identifier or document path publicly, even once reviewed", async () => {
      await admin
        .from("providers")
        .update({ application_status: "approved", publication_status: "published" })
        .eq("id", providerId);

      await admin
        .from("provider_credentials")
        .update({
          review_status: "reviewed",
          public_label: "Insurance document reviewed through June 2027",
        })
        .eq("id", credentialId);

      const { data } = await anon
        .from("public_provider_credentials")
        .select("*")
        .eq("provider_id", providerId);

      expect(data).toHaveLength(1);
      const columns = Object.keys(data![0]!);
      for (const forbidden of ["identifier", "document_path", "review_notes", "reviewed_by"]) {
        expect(columns, `must not expose ${forbidden}`).not.toContain(forbidden);
      }
      expect(data![0]!.public_label).toBe("Insurance document reviewed through June 2027");
    });

    it("clears the public claim when a credential lapses", async () => {
      // A sentence saying "reviewed through June 2027" must stop being shown
      // once that date has passed, or the site is asserting something untrue.
      await admin
        .from("provider_credentials")
        .update({ expires_at: "2020-01-01" })
        .eq("id", credentialId);

      const { error } = await admin.rpc("expire_lapsed_credentials");
      expect(error).toBeNull();

      const { data: after } = await admin
        .from("provider_credentials")
        .select("review_status, public_label")
        .eq("id", credentialId)
        .single();

      expect(after!.review_status).toBe("expired");
      expect(after!.public_label).toBeNull();

      const { data: publicView } = await anon
        .from("public_provider_credentials")
        .select("provider_id")
        .eq("provider_id", providerId);
      expect(publicView).toEqual([]);
    });

    it("surfaces expiring credentials to the reminder job", async () => {
      await admin
        .from("provider_credentials")
        .update({
          review_status: "reviewed",
          public_label: "Insurance document reviewed through next month",
          expires_at: new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10),
          expiry_reminded_at: null,
        })
        .eq("id", credentialId);

      const { data } = await admin.rpc("credentials_needing_expiry_reminder", { days_ahead: 45 });
      const ids = ((data ?? []) as { credential_id: string }[]).map((row) => row.credential_id);
      expect(ids).toContain(credentialId);

      // Idempotent: once reminded, it drops out until the window reopens.
      await admin
        .from("provider_credentials")
        .update({ expiry_reminded_at: new Date().toISOString() })
        .eq("id", credentialId);

      const { data: second } = await admin.rpc("credentials_needing_expiry_reminder", {
        days_ahead: 45,
      });
      const secondIds = ((second ?? []) as { credential_id: string }[]).map(
        (row) => row.credential_id,
      );
      expect(secondIds).not.toContain(credentialId);
    });
  });

  describe("membership", () => {
    it("does NOT let a stranger add themselves to a business", async () => {
      const { error } = await outsider.client.from("provider_members").insert({
        provider_id: providerId,
        user_id: outsider.id,
        member_role: "owner",
      });

      expect(error).not.toBeNull();
    });

    it("does NOT let an outsider read the business's credentials", async () => {
      const { data } = await outsider.client
        .from("provider_credentials")
        .select("id")
        .eq("provider_id", providerId);
      expect(data).toEqual([]);
    });
  });
});
