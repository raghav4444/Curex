import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 20000,
    hookTimeout: 20000,
    globals: true,
    pool: "forks",
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "apps/web/src"),
      "@aetherrx/config": path.resolve(__dirname, "packages/config/src/index.ts"),
      "@aetherrx/observability": path.resolve(__dirname, "packages/observability/src/index.ts"),
      "@aetherrx/validation": path.resolve(__dirname, "packages/validation/src/index.ts"),
      "@aetherrx/database": path.resolve(__dirname, "packages/database/src/index.ts"),
      "@aetherrx/auth": path.resolve(__dirname, "packages/auth/src/index.ts"),
      "@aetherrx/inventory": path.resolve(__dirname, "packages/inventory/src/index.ts"),
    },
  },
});
