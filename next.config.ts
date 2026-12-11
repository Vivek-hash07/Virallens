import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't let `next dev` write its managed blocks into AGENTS.md. The
  // project's own agent guide lives there.
  agentRules: false,
  experimental: {
    agentFeedback: false,
    agentUpgrade: false,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
