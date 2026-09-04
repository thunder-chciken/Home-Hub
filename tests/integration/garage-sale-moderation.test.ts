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
 * Garage-sale moderation boundaries.
 *
 * A published garage sale eventually publishes somebody's home address, so the
 * whole milestone rests on two claims:
 *
 *   1. A poster can submit their listing and take it down, and can do nothing
 *      else to its moderation state — in particular they cannot publish it.
 *   2. The public view never carries an exact address or an exact coordinate
 *      before the poster's reveal time, whatever the base table holds.
 *
 * Both are asserted through PostgREST with real JWTs, which is the path a
 * browser actually takes.
 */

const describeIfConfigured = supabaseConfigured ? describe : describe.skip;

/** Plano, to two more decimals than we will ever publish. */
const EXACT_LAT = 33.0198123;
const EXACT_LNG = -96.6989456;

describeIfConfigured("garage sale moderation", () => {
  const admin = supabaseConfigured ? adminClient() : (null as unknown as SupabaseClient);
  const anon = supabaseConfigured ? anonymousClient() : (null as unknown as SupabaseClient);
  const suffix = runId();

  let poster: TestUser;
  let outsider: TestUser;
  let saleId = "";
  let marketId = "";

  const saleIds: string[] = [];

  beforeAll(async () => {
    poster = await createTestUser(admin, "gs-poster", suffix);
    outsider = await createTestUser(admin, "gs-outsider", suffix);

    const { data: market } = await admin
      .from("markets")
      .select("id")
      .eq("slug", "dallas-fort-worth")
      .single();
    marketId = market!.id;

    const now = Date.now();
    const { data: sale, error } = await admin
      .from("garage_sales")
      .insert({
        owner_id: poster.id,
        slug: `moderation-fixture-${suffix}`,
        title: "Moderation fixture sale",
        description: "A fixture listing used to exercise the moderation boundaries.",
        market_id: marketId,
        address_line1: "1420 Willow Bend Drive",
        zip_code: "75093",
        neighborhood: "Willow Bend",
        start_at: new Date(now + 3 * 24 * 60 * 60_000).toISOString(),
        end_at: new Date(now + 3 * 24 * 60 * 60_000 + 6 * 60 * 60_000).toISOString(),
        // Deliberately in the future: every "before reveal" assertion below
        // depends on it.
        address_reveal_at: new Date(now + 3 * 24 * 60 * 60_000).toISOString(),
        contact_name: "Fixture Poster",
        contact_email: poster.email,
        status: "draft",
      })
      .select("id")
      .single();

    // Asserted, not assumed. A fixture that silently failed to insert would make
    // every test below pass for the wrong reason.
    expect(error).toBeNull();
    saleId = sale!.id;
    saleIds.push(saleId);
  });

  afterAll(async () => {
    if (!supabaseConfigured) return;
    await admin.from("garage_sales").delete().in("id", saleIds);
    await deleteTestUsers(admin, [poster, outsider]);
  });

  describe("the poster", () => {
    it("can edit their own draft", async () => {
      const { data, error } = await poster.client
        .from("garage_sales")
        .update({ description: "Furniture, tools and a great many books." })
        .eq("id", saleId)
        .select("id");

      expect(error).toBeNull();
      expect(data).toHaveLength(1);
    });

    it("cannot be seen or edited by anybody else", async () => {
      const { data: read } = await outsider.client
        .from("garage_sales")
        .select("id")
        .eq("id", saleId);
      expect(read ?? []).toEqual([]);

      const { data: written } = await outsider.client
        .from("garage_sales")
        .update({ title: "Hijacked" })
        .eq("id", saleId)
        .select("id");
      expect(written ?? []).toEqual([]);
    });

    it("is absent from the public listings while it is a draft", async () => {
      const { data } = await anon.from("public_garage_sale_listings").select("id").eq("id", saleId);
      expect(data).toEqual([]);
    });

    it("can submit it for review", async () => {
      const { data, error } = await poster.client
        .from("garage_sales")
        .update({ status: "pending_review" })
        .eq("id", saleId)
        .select("id, submitted_at");

      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      expect(data![0]!.submitted_at).toBeTruthy();
    });

    it("does NOT let the poster publish it themselves", async () => {
      const { error } = await poster.client
        .from("garage_sales")
        .update({ status: "published" })
        .eq("id", saleId);

      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/administrator/i);

      const { data } = await admin.from("garage_sales").select("status").eq("id", saleId).single();
      expect(data!.status).toBe("pending_review");
    });

    it("does NOT let the poster write their own coordinates", async () => {
      // Otherwise a listing could be pinned anywhere at all, including on
      // somebody else's house.
      const { error } = await poster.client
        .from("garage_sales")
        .update({ exact_latitude: 40.7128, exact_longitude: -74.006 })
        .eq("id", saleId);

      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/approved/i);
    });

    it("does NOT let the poster rewrite the moderation record", async () => {
      const { error } = await poster.client
        .from("garage_sales")
        .update({ published_at: new Date().toISOString() })
        .eq("id", saleId);

      expect(error).not.toBeNull();
    });

    it("lets the poster change their own reveal time", async () => {
      const { data: current } = await admin
        .from("garage_sales")
        .select("start_at")
        .eq("id", saleId)
        .single();

      const earlier = new Date(
        new Date(current!.start_at as string).getTime() - 24 * 60 * 60_000,
      ).toISOString();

      const { error } = await poster.client
        .from("garage_sales")
        .update({ address_reveal_at: earlier })
        .eq("id", saleId);

      expect(error).toBeNull();
    });
  });

  describe("publication", () => {
    it("derives the public coordinate from the exact one, rounded", async () => {
      const { error } = await admin
        .from("garage_sales")
        .update({
          status: "published",
          published_at: new Date().toISOString(),
          exact_latitude: EXACT_LAT,
          exact_longitude: EXACT_LNG,
        })
        .eq("id", saleId);
      expect(error).toBeNull();

      const { data } = await admin
        .from("garage_sales")
        .select("public_latitude, public_longitude")
        .eq("id", saleId)
        .single();

      // Two decimal places — roughly a kilometre. Never written by a caller.
      expect(data!.public_latitude).toBeCloseTo(33.02, 6);
      expect(data!.public_longitude).toBeCloseTo(-96.7, 6);
    });

    it("shows the rounded coordinate publicly, never the exact one", async () => {
      // The reveal time is still in the future, set in the fixture.
      const { data } = await anon
        .from("public_garage_sale_listings")
        .select("address_revealed, address_line1, latitude, longitude")
        .eq("id", saleId)
        .single();

      expect(data!.address_revealed).toBe(false);
      expect(data!.address_line1).toBeNull();
      expect(data!.latitude).toBeCloseTo(33.02, 6);
      expect(data!.longitude).toBeCloseTo(-96.7, 6);
      // The one that matters: the precise value is nowhere in the response.
      expect(data!.latitude).not.toBeCloseTo(EXACT_LAT, 5);
    });

    it("gives an anonymous visitor no route to the exact address at all", async () => {
      const { data, error } = await anon
        .from("garage_sales")
        .select("address_line1, exact_latitude")
        .eq("id", saleId);

      // Either the policy returns nothing or PostgREST refuses. Both are fine;
      // what must not happen is a row coming back with an address in it.
      expect(error !== null || (data ?? []).length === 0).toBe(true);
    });

    it("releases the exact address once the reveal time has passed", async () => {
      await admin
        .from("garage_sales")
        .update({ address_reveal_at: new Date(Date.now() - 60_000).toISOString() })
        .eq("id", saleId);

      const { data } = await anon
        .from("public_garage_sale_listings")
        .select("address_revealed, address_line1, latitude")
        .eq("id", saleId)
        .single();

      expect(data!.address_revealed).toBe(true);
      expect(data!.address_line1).toBe("1420 Willow Bend Drive");
      expect(data!.latitude).toBeCloseTo(EXACT_LAT, 6);
    });
  });

  describe("taking it down", () => {
    it("lets the poster cancel, and erases the address with it", async () => {
      const { error } = await poster.client
        .from("garage_sales")
        .update({
          status: "canceled",
          address_line1: "",
          address_line2: null,
          exact_latitude: null,
          exact_longitude: null,
        })
        .eq("id", saleId);

      expect(error).toBeNull();

      const { data } = await admin
        .from("garage_sales")
        .select("status, address_line1, exact_latitude, public_latitude")
        .eq("id", saleId)
        .single();

      expect(data!.status).toBe("canceled");
      expect(data!.address_line1).toBe("");
      expect(data!.exact_latitude).toBeNull();
      // The derived pair goes with it, rather than lingering as a stale hint.
      expect(data!.public_latitude).toBeNull();
    });

    it("disappears from the public listings immediately", async () => {
      const { data } = await anon.from("public_garage_sale_listings").select("id").eq("id", saleId);
      expect(data).toEqual([]);
    });
  });

  describe("expiry", () => {
    it("retires a finished sale and erases its address", async () => {
      const now = Date.now();
      const { data: finished, error: insertError } = await admin
        .from("garage_sales")
        .insert({
          owner_id: poster.id,
          slug: `expiry-fixture-${suffix}`,
          title: "Expiry fixture sale",
          description: "A fixture listing whose end time is already behind us.",
          market_id: marketId,
          address_line1: "9 Old Oak Lane",
          zip_code: "75093",
          start_at: new Date(now - 8 * 60 * 60_000).toISOString(),
          end_at: new Date(now - 60_000).toISOString(),
          address_reveal_at: new Date(now - 8 * 60 * 60_000).toISOString(),
          exact_latitude: EXACT_LAT,
          exact_longitude: EXACT_LNG,
          status: "published",
          published_at: new Date(now - 24 * 60 * 60_000).toISOString(),
        })
        .select("id")
        .single();

      expect(insertError).toBeNull();
      saleIds.push(finished!.id);

      // Already gone from the public view before the job runs — the view checks
      // `end_at` on every read, so a missed cron cannot expose an address.
      const { data: beforeJob } = await anon
        .from("public_garage_sale_listings")
        .select("id")
        .eq("id", finished!.id);
      expect(beforeJob).toEqual([]);

      const { error: jobError } = await admin.rpc("expire_finished_garage_sales");
      expect(jobError).toBeNull();

      const { data: after } = await admin
        .from("garage_sales")
        .select("status, address_line1, exact_latitude")
        .eq("id", finished!.id)
        .single();

      expect(after!.status).toBe("expired");
      expect(after!.address_line1).toBe("");
      expect(after!.exact_latitude).toBeNull();
    });
  });
});
