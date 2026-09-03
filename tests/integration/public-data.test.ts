import { describe, expect, it } from "vitest";

import { serviceCategories } from "@/lib/data/categories";
import { plans } from "@/lib/data/plans";
import { adminClient, anonymousClient, supabaseConfigured } from "./support/supabase";

/**
 * The public data surface, read exactly as a logged-out visitor reads it.
 *
 * These replace the fixture-based unit tests that existed while the public site
 * rendered from in-repo TypeScript. Now that providers and garage sales come
 * from the database, asserting against a fixture would prove nothing about what
 * a visitor actually sees.
 */

const describeIfConfigured = supabaseConfigured ? describe : describe.skip;

describeIfConfigured("public data surface", () => {
  const anon = supabaseConfigured ? anonymousClient() : null!;
  const admin = supabaseConfigured ? adminClient() : null!;

  // ---------------------------------------------------------------------------
  // Reference data stays canonical in TypeScript and is seeded into the
  // database. That is a deliberate choice, but it means two copies exist — so
  // these assertions exist to make drift impossible to miss.
  // ---------------------------------------------------------------------------

  describe("reference data matches the seeded database", () => {
    it("has the same ten service categories, with the same slugs and order", async () => {
      const { data, error } = await anon
        .from("service_categories")
        .select("slug, name, display_order, is_active")
        .eq("is_active", true)
        .order("display_order");

      expect(error).toBeNull();
      expect(data?.map((row) => row.slug)).toEqual(serviceCategories.map((c) => c.slug));
      expect(data?.map((row) => row.name)).toEqual(serviceCategories.map((c) => c.name));
    });

    it("has the same three plans, at the same prices in integer cents", async () => {
      const { data } = await anon
        .from("plans")
        .select("slug, price_cents, billing_interval")
        .eq("is_active", true)
        .order("display_order");

      expect(data?.map((row) => row.slug)).toEqual(plans.map((p) => p.slug));
      expect(data?.map((row) => row.price_cents)).toEqual(plans.map((p) => p.priceCents));
    });

    it("has both states active, with a catch-all market in each", async () => {
      const { data: states } = await anon.from("states").select("code").eq("is_active", true);
      expect(states?.map((row) => row.code).toSorted()).toEqual(["OK", "TX"]);

      // Without a catch-all per state, "statewide" would only mean "the metros
      // we happened to list".
      const { data: catchAlls } = await anon
        .from("markets")
        .select("state_code")
        .eq("is_catch_all", true);
      expect(catchAlls?.map((row) => row.state_code).toSorted()).toEqual(["OK", "TX"]);
    });
  });

  // ---------------------------------------------------------------------------
  // The directory view a visitor actually reads
  // ---------------------------------------------------------------------------

  describe("provider directory view", () => {
    it("returns published providers to an anonymous visitor", async () => {
      const { data, error } = await anon.from("public_provider_directory").select("*");
      expect(error).toBeNull();
      expect(data?.length).toBeGreaterThan(0);
    });

    it("carries no private column", async () => {
      const { data } = await anon.from("public_provider_directory").select("*").limit(1);
      const columns = Object.keys(data![0]!);
      for (const forbidden of [
        "legal_name",
        "address_line1",
        "address_zip",
        "application_status",
        "publication_status",
        "approved_by",
        "suspension_reason",
      ]) {
        expect(columns, `must not expose ${forbidden}`).not.toContain(forbidden);
      }
    });

    it("never invents a rating where no published review exists", async () => {
      const { data } = await anon
        .from("public_provider_directory")
        .select("slug, rating_average, rating_count");

      for (const row of data ?? []) {
        if (row.rating_count === 0) expect(row.rating_average).toBeNull();
      }
    });

    it("exposes credentials only as the reviewed sentence", async () => {
      const { data } = await anon.from("public_provider_directory").select("slug, credentials");

      for (const row of data ?? []) {
        for (const credential of (row.credentials ?? []) as Record<string, unknown>[]) {
          expect(Object.keys(credential).toSorted()).toEqual(["label", "reviewedThrough", "type"]);
          expect(String(credential.label)).not.toMatch(/\bverified\b/i);
        }
      }
    });

    it("hides a provider the moment it is unpublished", async () => {
      const { data: before } = await anon
        .from("public_provider_directory")
        .select("slug")
        .eq("slug", "demo-provider-plano-grounds");
      expect(before).toHaveLength(1);

      await admin
        .from("providers")
        .update({ publication_status: "suspended" })
        .eq("slug", "demo-provider-plano-grounds");

      const { data: during } = await anon
        .from("public_provider_directory")
        .select("slug")
        .eq("slug", "demo-provider-plano-grounds");
      expect(during).toEqual([]);

      await admin
        .from("providers")
        .update({ publication_status: "published" })
        .eq("slug", "demo-provider-plano-grounds");
    });
  });

  // ---------------------------------------------------------------------------
  // Garage sales: the reveal and expiry rules, decided in SQL
  // ---------------------------------------------------------------------------

  describe("garage sale listings view", () => {
    it("returns active sales to an anonymous visitor", async () => {
      const { data, error } = await anon.from("public_garage_sale_listings").select("*");
      expect(error).toBeNull();
      expect(data?.length).toBeGreaterThan(0);
    });

    it("withholds the exact address until the poster's reveal time", async () => {
      const { data } = await anon
        .from("public_garage_sale_listings")
        .select("slug, address_revealed, address_line1");

      for (const row of data ?? []) {
        if (!row.address_revealed) {
          expect(row.address_line1, `${row.slug} leaked its address before reveal`).toBeNull();
        }
      }
    });

    it("never returns the exact private coordinates before reveal", async () => {
      const { data: publicRows } = await anon
        .from("public_garage_sale_listings")
        .select("slug, address_revealed, latitude, longitude")
        .eq("address_revealed", false);

      const { data: privateRows } = await admin
        .from("garage_sales")
        .select("slug, exact_latitude, exact_longitude");

      const exact = new Map(privateRows?.map((r) => [r.slug, r]) ?? []);

      for (const row of publicRows ?? []) {
        const truth = exact.get(row.slug);
        if (!truth?.exact_latitude) continue;
        // The public pair must be the rounded one, not the stored exact one.
        expect(row.latitude).not.toBe(truth.exact_latitude);
        expect(row.longitude).not.toBe(truth.exact_longitude);
      }
    });

    it("drops a sale out of the view the moment it ends", async () => {
      const slug = "demo-listing-multi-family-sale";
      const { data: original } = await admin
        .from("garage_sales")
        .select("start_at, end_at, address_reveal_at")
        .eq("slug", slug)
        .single();

      // Move the whole sale into the past. `address_reveal_at` has to move with
      // it: a check constraint requires reveal <= end, and an update that
      // violates it fails rather than partially applying.
      const { error: moveError } = await admin
        .from("garage_sales")
        .update({
          start_at: "2020-01-04T14:00:00Z",
          end_at: "2020-01-04T20:00:00Z",
          address_reveal_at: "2020-01-03T20:00:00Z",
        })
        .eq("slug", slug);
      // Asserted, not assumed: an unchecked fixture write that silently fails
      // turns this into a test that passes without testing anything.
      expect(moveError).toBeNull();

      // The scheduled expiry job has deliberately not been run, so this proves
      // the view itself is the guarantee rather than the cleanup.
      const { data: hidden } = await anon
        .from("public_garage_sale_listings")
        .select("slug")
        .eq("slug", slug);
      expect(hidden).toEqual([]);

      const { error: restoreError } = await admin
        .from("garage_sales")
        .update({
          start_at: original!.start_at,
          end_at: original!.end_at,
          address_reveal_at: original!.address_reveal_at,
        })
        .eq("slug", slug);
      expect(restoreError).toBeNull();
    });

    it("erases the exact address when the expiry job runs", async () => {
      const slug = "demo-listing-moving-sale";
      const { data: original } = await admin
        .from("garage_sales")
        .select("start_at, end_at, address_reveal_at, address_line1, status")
        .eq("slug", slug)
        .single();

      const { error: moveError } = await admin
        .from("garage_sales")
        .update({
          start_at: "2020-02-01T14:00:00Z",
          end_at: "2020-02-01T20:00:00Z",
          address_reveal_at: "2020-01-31T20:00:00Z",
        })
        .eq("slug", slug);
      expect(moveError).toBeNull();

      const { error: jobError } = await admin.rpc("expire_finished_garage_sales");
      expect(jobError).toBeNull();

      const { data: after } = await admin
        .from("garage_sales")
        .select("status, address_line1, exact_latitude")
        .eq("slug", slug)
        .single();

      expect(after!.status).toBe("expired");
      expect(after!.address_line1).toBe("");
      expect(after!.exact_latitude).toBeNull();

      // Restore, including the address the job just erased.
      const { error: restoreError } = await admin
        .from("garage_sales")
        .update({
          start_at: original!.start_at,
          end_at: original!.end_at,
          address_reveal_at: original!.address_reveal_at,
          address_line1: original!.address_line1,
          exact_latitude: 33.0198,
          exact_longitude: -96.6989,
          status: original!.status,
          expired_at: null,
        })
        .eq("slug", slug);
      expect(restoreError).toBeNull();
    });
  });
});

/**
 * Rules that only exist because coverage went statewide.
 */
describeIfConfigured("statewide geography", () => {
  const anon = supabaseConfigured ? anonymousClient() : null!;
  const admin = supabaseConfigured ? adminClient() : null!;

  it("resolves every boundary ZIP to the right state and metro", async () => {
    const cases: [string, string | null, string | null][] = [
      ["75074", "TX", "Dallas–Fort Worth"],
      ["76102", "TX", "Dallas–Fort Worth"],
      ["77002", "TX", "Houston"],
      ["78701", "TX", "Austin"],
      // Two Austin ZIPs that sit inside Oklahoma's numeric range.
      ["73301", "TX", "Austin"],
      // El Paso's detached 885xx block.
      ["88510", "TX", "El Paso"],
      ["79901", "TX", "El Paso"],
      ["73102", "OK", "Oklahoma City"],
      ["74103", "OK", "Tulsa"],
      // The Oklahoma panhandle has no metro, so it falls to the catch-all
      // rather than being pinned to a city hours away.
      ["73942", "OK", "Elsewhere in Oklahoma"],
      // Outside coverage entirely.
      ["90210", null, null],
      ["10001", null, null],
      ["72201", null, null],
    ];

    for (const [zip, state, market] of cases) {
      const { data } = await anon.rpc("resolve_zip", { candidate: zip });
      const row = Array.isArray(data) ? data[0] : data;
      expect(row?.state_code ?? null, `zip ${zip} state`).toBe(state);
      expect(row?.market_name ?? null, `zip ${zip} market`).toBe(market);
    }
  });

  it("reports honest confidence — a catch-all is not a metro match", async () => {
    const { data: metro } = await anon.rpc("resolve_zip", { candidate: "75074" });
    const { data: fallback } = await anon.rpc("resolve_zip", { candidate: "73942" });

    expect((Array.isArray(metro) ? metro[0] : metro)?.confidence).toBe("metro");
    expect((Array.isArray(fallback) ? fallback[0] : fallback)?.confidence).toBe("state");
  });

  it("rejects malformed input rather than guessing", async () => {
    for (const input of ["", "750", "abcde", "7507"]) {
      const { data } = await anon.rpc("resolve_zip", { candidate: input });
      expect(Array.isArray(data) ? data.length : data, `input ${input!}`).toBeFalsy();
    }
  });

  it("keeps the config coverage labels in step with the active states", async () => {
    // ACTIVE_STATES and COVERAGE_LABEL are the one place geography is written
    // twice. This makes forgetting to update them a failing test rather than a
    // page that quietly lies about where we operate.
    const { ACTIVE_STATES, COVERAGE_LABEL } = await import("@/lib/config/geography");
    const { data } = await anon.from("states").select("code, name").eq("is_active", true);

    const fromDb = (data ?? []).map((row) => row.code).toSorted();
    expect(ACTIVE_STATES.map((state) => state.code).toSorted()).toEqual(fromDb);

    for (const row of data ?? []) {
      expect(COVERAGE_LABEL, `${row.name} missing from the coverage label`).toContain(row.name);
    }
  });

  it("refuses a request whose ZIP and market are in different states", async () => {
    const { data: tulsa } = await admin.from("markets").select("id").eq("slug", "tulsa").single();
    const { data: category } = await admin
      .from("service_categories")
      .select("id")
      .eq("slug", "roofing")
      .single();

    // A Plano ZIP filed under a Tulsa market — the kind of mismatch a broken
    // form or a bad import produces.
    const { error } = await admin.from("service_requests").insert({
      category_id: category!.id,
      market_id: tulsa!.id,
      title: "Mismatched location",
      description: "Fixture",
      zip_code: "75074",
      contact_name: "Fixture",
      contact_email: "mismatch@example.com",
    });

    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/is in TX but the chosen location is in OK/i);
  });

  it("keeps every state's coverage genuinely statewide via a catch-all market", async () => {
    const { data } = await anon
      .from("markets")
      .select("state_code, slug, kind")
      .eq("is_catch_all", true);

    expect(data).toHaveLength(2);
    for (const row of data ?? []) {
      expect(row.kind).toBe("statewide_other");
    }
  });

  it("caps sponsored slots per category per metro, not per category overall", async () => {
    // Two different metros, same category, same slot number: both must be
    // allowed, because the unique index is (category, market, slot).
    const { data: markets } = await admin
      .from("markets")
      .select("id, slug")
      .in("slug", ["houston", "tulsa"]);
    expect(markets).toHaveLength(2);

    const { data: category } = await admin
      .from("service_categories")
      .select("id")
      .eq("slug", "painting")
      .single();

    const created: string[] = [];
    for (const market of markets ?? []) {
      const { data: provider } = await admin
        .from("providers")
        .insert({
          slug: `market-cap-${market.slug}-${Date.now()}`,
          legal_name: "Market cap fixture",
          public_name: "Market cap fixture",
          primary_contact_name: "Fixture",
          application_status: "approved",
          publication_status: "published",
        })
        .select("id")
        .single();
      created.push(provider!.id);

      await admin.from("provider_services").insert({
        provider_id: provider!.id,
        category_id: category!.id,
      });
      await admin.from("provider_markets").insert({
        provider_id: provider!.id,
        market_id: market.id,
      });

      const { error } = await admin.from("sponsored_placements").insert({
        provider_id: provider!.id,
        category_id: category!.id,
        market_id: market.id,
        display_order: 1,
        status: "active",
      });
      expect(error, `slot 1 in ${market.slug}`).toBeNull();
    }

    await admin.from("providers").delete().in("id", created);
  });

  it("refuses a sponsored placement in a metro the provider does not serve", async () => {
    const { data: houston } = await admin
      .from("markets")
      .select("id")
      .eq("slug", "houston")
      .single();
    const { data: category } = await admin
      .from("service_categories")
      .select("id")
      .eq("slug", "air-conditioning-heating")
      .single();
    const { data: provider } = await admin
      .from("providers")
      .select("id")
      .eq("slug", "demo-provider-north-plano-mechanical")
      .single();

    // The demo provider serves Dallas–Fort Worth only. Paying for Houston must
    // not put it in front of Houston.
    const { error } = await admin.from("sponsored_placements").insert({
      provider_id: provider!.id,
      category_id: category!.id,
      market_id: houston!.id,
      display_order: 2,
      status: "active",
    });

    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/does not serve/i);
  });
});

/**
 * ZIP lookup and the per-metro pages it feeds.
 */
describeIfConfigured("zip lookup", () => {
  const anon = supabaseConfigured ? anonymousClient() : null!;
  const admin = supabaseConfigured ? adminClient() : null!;

  it("tolerates the ways people actually type a ZIP", async () => {
    for (const input of ["75074", " 75074 ", "75074-1234", "75074 1234"]) {
      const { data } = await anon.rpc("resolve_zip", { candidate: input });
      const row = Array.isArray(data) ? data[0] : data;
      expect(row?.market_name, `input ${JSON.stringify(input)}`).toBe("Dallas–Fort Worth");
    }
  });

  it("covers every prefix in an active state, so no ZIP falls through", async () => {
    // Any prefix without a metro must still resolve, via its state's catch-all.
    // A prefix that resolved to nothing would be a homeowner told we do not
    // serve them when we do.
    const { data: prefixes } = await admin
      .from("zip_prefixes")
      .select("prefix, state_code, market_id");

    expect(prefixes?.length).toBeGreaterThan(60);

    for (const row of prefixes ?? []) {
      const zip = `${row.prefix}01`;
      const { data } = await anon.rpc("resolve_zip", { candidate: zip });
      const resolved = Array.isArray(data) ? data[0] : data;
      expect(resolved?.state_code, `prefix ${row.prefix}`).toBe(row.state_code);
      expect(resolved?.market_id, `prefix ${row.prefix} resolved to nothing`).toBeTruthy();
    }
  });

  it("adding a state is data, not a deploy", async () => {
    // The whole point of the zip_prefixes table. Insert a state, a market and a
    // prefix, and resolution works immediately — no code change anywhere.
    await admin.from("states").upsert({
      code: "ZZ",
      name: "Testland",
      slug: "testland",
      is_active: true,
      display_order: 99,
    });

    const { data: market } = await admin
      .from("markets")
      .insert({
        state_code: "ZZ",
        name: "Test City",
        slug: "test-city-fixture",
        kind: "metro",
      })
      .select("id")
      .single();

    await admin.from("zip_prefixes").insert({
      prefix: "009",
      state_code: "ZZ",
      market_id: market!.id,
      note: "integration fixture",
    });

    const { data } = await anon.rpc("resolve_zip", { candidate: "00912" });
    const row = Array.isArray(data) ? data[0] : data;
    expect(row?.state_code).toBe("ZZ");
    expect(row?.market_name).toBe("Test City");

    // And deactivating the state takes it back out of coverage.
    await admin.from("states").update({ is_active: false }).eq("code", "ZZ");
    const { data: after } = await anon.rpc("resolve_zip", { candidate: "00912" });
    expect(Array.isArray(after) ? after.length : after).toBeFalsy();

    await admin.from("zip_prefixes").delete().eq("prefix", "009");
    await admin.from("markets").delete().eq("slug", "test-city-fixture");
    await admin.from("states").delete().eq("code", "ZZ");
  });

  it("keeps every prefix pointing at a market in its own state", async () => {
    // A Texas prefix pointing at an Oklahoma metro would send a homeowner to
    // providers hundreds of miles away, and nothing else would catch it.
    const { data } = await admin
      .from("zip_prefixes")
      .select("prefix, state_code, markets(state_code)")
      .not("market_id", "is", null);

    for (const row of data ?? []) {
      const related = row.markets as { state_code: string }[] | { state_code: string } | null;
      const marketState = Array.isArray(related) ? related[0]?.state_code : related?.state_code;
      expect(marketState, `prefix ${row.prefix}`).toBe(row.state_code);
    }
  });
});
