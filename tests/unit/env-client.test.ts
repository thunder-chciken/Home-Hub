import { afterEach, describe, expect, it, vi } from "vitest";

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

describe("app URL resolution on a deployment", () => {
  // These run in a fresh module registry so the env module re-evaluates.
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
    vi.resetModules();
  });

  it("prefers an explicit NEXT_PUBLIC_APP_URL over anything Vercel injects", async () => {
    vi.resetModules();
    process.env.NEXT_PUBLIC_APP_URL = "https://planohomehub.example";
    process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL = "ignored.vercel.app";
    const { clientEnv: env } = await import("@/lib/env/client");
    expect(env.NEXT_PUBLIC_APP_URL).toBe("https://planohomehub.example");
  });

  it("falls back to the Vercel production host rather than to localhost", async () => {
    vi.resetModules();
    delete process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL = "home-hub.vercel.app";
    const { clientEnv: env } = await import("@/lib/env/client");
    expect(env.NEXT_PUBLIC_APP_URL).toBe("https://home-hub.vercel.app");
  });

  it("falls back to the per-deployment host for a preview build", async () => {
    vi.resetModules();
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;
    process.env.NEXT_PUBLIC_VERCEL_URL = "home-hub-abc123.vercel.app";
    const { clientEnv: env } = await import("@/lib/env/client");
    expect(env.NEXT_PUBLIC_APP_URL).toBe("https://home-hub-abc123.vercel.app");
  });

  it("only uses localhost when nothing at all is configured", async () => {
    vi.resetModules();
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.NEXT_PUBLIC_VERCEL_URL;
    const { clientEnv: env } = await import("@/lib/env/client");
    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
  });
});
