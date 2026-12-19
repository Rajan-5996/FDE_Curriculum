import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // Requests arrive through nginx (localhost:8080) with x-forwarded-host
      // set to the upstream (host.docker.internal:3000); allow both.
      allowedOrigins: [
        "localhost:8080",
        "localhost:3000",
        "host.docker.internal:3000",
      ],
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
