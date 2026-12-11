import path from "node:path";
import type { NextConfig } from "next";

// The browser only ever talks to this Next.js origin. /api/* is proxied to the Express API,
// so the session cookie stays first-party and httpOnly, and no CORS is needed in production.
const API_URL = process.env.API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
