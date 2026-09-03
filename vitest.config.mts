import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import dotenv from "dotenv";
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Integration tests talk to the real Supabase project, so they need the same
// credentials the app uses. Loaded here rather than in a setup file so the
// values exist before any module that reads process.env is imported.
dotenv.config({ path: ".env.local", quiet: true });

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  resolve: {
    alias: {
      // `server-only` throws by design when imported outside a server component.
      // Tests run in Node, so stub it — the guard still does its real job at
      // build time, which is where a client-bundle leak would actually happen.
      "server-only": fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/{unit,integration}/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["tests/e2e/**", "node_modules/**", ".next/**"],
    // Integration specs sign users in and out against a shared project; running
    // them in parallel would have them trample each other's sessions.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
