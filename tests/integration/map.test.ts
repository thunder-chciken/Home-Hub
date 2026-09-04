import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonymousClient, runId, supabaseConfigured } from "./support/supabase";

/**
 * Map privacy.
 *
 * The application form tells every business its address is never published.
 * Putting providers on a map is only defensible because it is opt-in, and these
 * assertions are what hold that line.
 */

const describeIfConfigured = supabaseConfigured ? describe : describe.skip;

describeIfConfigured("map pins", () => {
  const admin = supabaseConfigured ? adminClient() : (null as unknown as SupabaseClient);
  const anon = supabaseConfigured ? anonymousClient() : (null as unknown as SupabaseClient);
  const suffix = runId();

  let optedOut = "";
  let optedIn = "";
  const created: string[] = [];

  beforeAll(async () => {
    const { data: market } = await admin.from("markets").select("id").eq("slug", "austin").single();
    const { data: category } = await admin
      .from("service_categories")
      .select("id")
      .eq("slug", "electrical")
      .single();

    for (const [label, optIn] of [
      ["out", false],
      ["in", true],
    ] as const) {
      const { data: provider, error } = await admin
        .from("providers")
        .insert({
          slug: `map-fixture-${label}-${suffix}`,
          legal_name: `Map fixture ${label}`,
          public_name: `Map fixture ${label}`,
          primary_contact_name: "Fixture",
          address_line1: "500 Congress Avenue",
          address_city: "Austin",
          address_state: "TX",
          address_zip: "78701",
          show_public_address: optIn,
          public_latitude: optIn ? 30.2672 : null,
          public_longitude: optIn ? -97.7431 : null,
          application_status: "approved",
          publication_status: "published",
        })
        .select("id")
        .single();

      if (error) throw new Error(`fixture ${label}: ${error.message}`);
      created.push(provider!.id);
      if (optIn) optedIn = provider!.id;
      else optedOut = provider!.id;

      await admin
        .from("provider_services")
        .insert({ provider_id: provider!.id, category_id: category!.id });
      await admin
        .from("provider_markets")
        .insert({ provider_id: provider!.id, market_id: market!.id });
    }
  });

  afterAll(async () => {
    if (!supabaseConfigured) return;
    await admin.from("providers").delete().in("id", created);
  });

  it("withholds the address of a business that did not opt in", async () => {
    const { data } = await anon.from("public_provider_map").select("*").eq("id", optedOut);
    expect(data).toHaveLength(1);

    const pin = data![0]!;
    expect(pin.address_line1).toBeNull();
    expect(pin.address_city).toBeNull();
    expect(pin.address_zip).toBeNull();
    expect(pin.is_exact_location).toBe(false);
  });

  it("pins an opted-out business at its metro centre, not its address", async () => {
    const { data } = await anon.from("public_provider_map").select("*").eq("id", optedOut);
    const { data: market } = await admin
      .from("markets")
      .select("latitude, longitude")
      .eq("slug", "austin")
      .single();

    expect(data![0]!.latitude).toBe(market!.latitude);
    expect(data![0]!.longitude).toBe(market!.longitude);
  });

  it("publishes the address of a business that did opt in", async () => {
    const { data } = await anon.from("public_provider_map").select("*").eq("id", optedIn);
    const pin = data![0]!;

    expect(pin.address_line1).toBe("500 Congress Avenue");
    expect(pin.is_exact_location).toBe(true);
  });

  it("erases the coordinates when a business opts back out", async () => {
    // Hiding a stored home address is not the same as not storing it.
    await admin.from("providers").update({ show_public_address: false }).eq("id", optedIn);

    const { data: row } = await admin
      .from("providers")
      .select("public_latitude, public_longitude, geocoded_at")
      .eq("id", optedIn)
      .single();

    expect(row!.public_latitude).toBeNull();
    expect(row!.public_longitude).toBeNull();
    expect(row!.geocoded_at).toBeNull();

    const { data: pin } = await anon.from("public_provider_map").select("*").eq("id", optedIn);
    expect(pin![0]!.address_line1).toBeNull();
    expect(pin![0]!.is_exact_location).toBe(false);
  });

  it("keeps unpublished businesses off the map entirely", async () => {
    await admin.from("providers").update({ publication_status: "draft" }).eq("id", optedOut);

    const { data } = await anon.from("public_provider_map").select("id").eq("id", optedOut);
    expect(data).toEqual([]);

    await admin.from("providers").update({ publication_status: "published" }).eq("id", optedOut);
  });

  it("never exposes the legal name on the map projection", async () => {
    const { data } = await anon.from("public_provider_map").select("*").limit(1);
    expect(Object.keys(data![0]!)).not.toContain("legal_name");
  });

  it("gives every market a centre, so no provider is unplottable", async () => {
    const { data } = await anon.from("markets").select("slug, latitude, longitude");
    for (const row of data ?? []) {
      expect(row.latitude, `${row.slug} has no latitude`).not.toBeNull();
      expect(row.longitude, `${row.slug} has no longitude`).not.toBeNull();
    }
  });

  it("withholds garage sale coordinates until reveal time", async () => {
    const { data } = await anon
      .from("public_garage_sale_listings")
      .select("slug, address_revealed, address_line1, latitude, longitude");

    const { data: truth } = await admin
      .from("garage_sales")
      .select("slug, exact_latitude, exact_longitude");
    const exact = new Map((truth ?? []).map((row) => [row.slug, row]));

    for (const pin of data ?? []) {
      if (pin.address_revealed) continue;
      expect(pin.address_line1, `${pin.slug} leaked its address`).toBeNull();
      const real = exact.get(pin.slug);
      if (real?.exact_latitude) {
        expect(pin.latitude, `${pin.slug} leaked exact coordinates`).not.toBe(real.exact_latitude);
      }
    }
  });
});
