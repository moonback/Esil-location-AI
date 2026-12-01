import { config } from "dotenv";
import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config.mts";

config({ path: ".env.local", quiet: true });

const merged = mergeConfig(
  base,
  defineConfig({
    test: {
      globalSetup: ["tests/integration/global-setup.ts"],
      testTimeout: 60_000,
      hookTimeout: 180_000,
    },
  }),
);
// mergeConfig concatenates arrays: replace the unit-test pattern instead.
merged.test!.include = ["tests/integration/**/*.test.ts"];

export default merged;
