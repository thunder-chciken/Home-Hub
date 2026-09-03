import { describe, expect, it } from "vitest";

import { clientEnv } from "@/lib/env/client";

describe("client environment", () => {
  it("falls back to safe defaults when nothing is configured", () => {
    expect(clientEnv.NEXT_PUBLIC_APP_NAME).toBeTruthy();
    expect(clientEnv.NEXT_PUBLIC_APP_URL).toMatch(/^https?:\/\//);
  });

  it("never leaves a trailing slash on the app URL", () => {
    expect(clientEnv.NEXT_PUBLIC_APP_URL).not.toMatch(/\/$/);
  });

  it("treats demo mode as a boolean, not a string", () => {
    expect(typeof clientEnv.NEXT_PUBLIC_DEMO_MODE).toBe("boolean");
  });

  it("reports optional integrations as undefined rather than empty strings", () => {
    for (const value of [
      clientEnv.NEXT_PUBLIC_SUPABASE_URL,
      clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      clientEnv.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
      clientEnv.NEXT_PUBLIC_MAPBOX_TOKEN,
    ]) {
      expect(value === undefined || value.length > 0).toBe(true);
    }
  });
});
