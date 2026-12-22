import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Town pages are static HTML in public/<town>/index.html. Vercel serves the
  // folder index on its own; this makes `next dev` (and any other host) do the same.
  async rewrites() {
    return [{ source: "/broken-arrow", destination: "/broken-arrow/index.html" }];
  },
};

export default nextConfig;
