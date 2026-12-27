import path from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  logging: { browserToTerminal: true },
  async redirects() {
    return [
      { source: "/settings", destination: "/settings/account", permanent: false },
      { source: "/commits/:commitSha", destination: "/builds?commit=:commitSha", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*{/}?", headers: [{ key: "X-Accel-Buffering", value: "no" }] },
      {
        source: "/trace-viewer/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "connect-src 'self'; frame-ancestors 'self'",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
