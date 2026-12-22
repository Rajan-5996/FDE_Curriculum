import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // The browser only ever talks to nginx (localhost:8080); nginx forwards to the client, whose own
      // port is bound to loopback / unpublished. Direct hits on the client's port are deliberately not allowed.
      allowedOrigins: ["localhost:8080", "host.docker.internal:3000"],
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
