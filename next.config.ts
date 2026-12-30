import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Garage-sale posts carry up to 10 photos. The form shrinks each one to a
  // ~1600px WebP in the browser first (a few hundred KB), so 8 MB is roomy.
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
  },
  // Town pages are static HTML in public/<town>/index.html. Vercel serves the
  // folder index on its own; this makes `next dev` (and any other host) do the same.
  async rewrites() {
    return [{ source: "/broken-arrow", destination: "/broken-arrow/index.html" }];
  },
};

export default nextConfig;
