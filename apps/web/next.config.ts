import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(import.meta.dirname, "../../"),
  transpilePackages: [
    "@aetherrx/auth",
    "@aetherrx/config",
    "@aetherrx/database",
    "@aetherrx/inventory",
    "@aetherrx/observability",
    "@aetherrx/ui",
    "@aetherrx/validation",
  ],
  images: {
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
