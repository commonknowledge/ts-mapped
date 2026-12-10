import fs from "fs";
import path from "path";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";
import type { ProvidedContext } from "vitest";

type VitestCredentials = ProvidedContext["credentials"];

interface TestCredentials extends VitestCredentials {
  env: {
    GOOGLE_CLIENT_ID: string;
    GOOGLE_CLIENT_SECRET: string;
    MAPBOX_SECRET_TOKEN: string;
    NGROK_AUTHTOKEN: string;
    ZETKIN_CLIENT_ID: string;
    ZETKIN_CLIENT_SECRET: string;
  };
}

const testCredentials = JSON.parse(
  fs.readFileSync("test_credentials.json", "utf8"),
) as TestCredentials;

for (const [key, value] of Object.entries(testCredentials.env)) {
  process.env[key] = String(value);
}

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  resolve: {
    alias: {
      // Tests run outside React Server Components, where this guard throws.
      // Its own empty.js is what server bundles get.
      "server-only": path.resolve("node_modules/server-only/empty.js"),
    },
  },
  test: {
    environment: "node",
    globalSetup: "./tests/setup.ts",
    provide: { credentials: testCredentials },
    server: {
      deps: {
        // Imports `next/cache` without an extension, which only resolves
        // when Vite (not Node) loads it
        inline: ["@workos-inc/authkit-nextjs"],
      },
    },
  },
});
