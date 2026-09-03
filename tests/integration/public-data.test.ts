import { describe, expect, it } from "vitest";

import { activeLocality } from "@/lib/config/locality";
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

    it("has the same Plano ZIP allowlist, with PO-box ZIPs marked non-residential", async () => {
      const { data } = await anon
        .from("locality_zip_codes")
        .select("zip_code, is_residential")
        .order("zip_code");

      const residential = data
        ?.filter((r) => r.is_residential)
        .map((r) => r.zip_code)
        .toSorted();
      const poBox = data
        ?.filter((r) => !r.is_residential)
        .map((r) => r.zip_code)
        .toSorted();

      expect(residential).toEqual([...activeLocality.residentialZipCodes].toSorted());
      expect(poBox).toEqual([...activeLocality.poBoxZipCodes].toSorted());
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
