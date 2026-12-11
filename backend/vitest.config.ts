import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 30000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://vl:vl@localhost:5432/virallens_test",
      JWT_SECRET: "test-secret-test-secret-test-secret",
      AI_PROVIDER: "fake",
      UPLOAD_DIR: "./.test-uploads",
    },
  },
});
