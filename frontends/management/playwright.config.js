import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const configDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(configDir, "..", "..");

const API_ORIGIN = "http://127.0.0.1:8000";
const WEB_ORIGIN = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./tests/global-setup.js",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  expect: { timeout: 10000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  use: {
    baseURL: WEB_ORIGIN,
    browserName: "chromium",
    headless: true,
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: [
    {
      command:
        "MANAGEMENT_API_ORIGIN=" +
        API_ORIGIN +
        " npm run build && MANAGEMENT_API_ORIGIN=" +
        API_ORIGIN +
        " node serve.mjs --port 4173 --api-origin " +
        API_ORIGIN,
      cwd: configDir,
      url: WEB_ORIGIN,
      reuseExistingServer: !process.env.CI,
      timeout: 60000,
    },
    {
      command: "uv run python backend/manage.py runserver 127.0.0.1:8000 --noreload",
      cwd: repoRoot,
      url: `${API_ORIGIN}/api/auth/me/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
      env: {
        ...process.env,
        MONGO_DB: "coffeeshop_e2e",
        MONGO_URI: "mongodb://127.0.0.1:27017/?directConnection=true",
        TOKEN_ACCESS_LIFETIME_SECONDS: "10",
        AUTH_LOGIN_THROTTLE_RATE: "1000/min",
        AUTH_REFRESH_THROTTLE_RATE: "1000/min",
        CORS_ALLOWED_ORIGINS: WEB_ORIGIN,
      },
    },
  ],
});
