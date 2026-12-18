import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./helpers.js";

const configDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(configDir, "..", "..", "..");
const E2E_ENV = {
  ...process.env,
  MONGO_DB: "coffeeshop_e2e",
  MONGO_URI: "mongodb://127.0.0.1:27017/?directConnection=true",
};

/**
 * Reset the isolated E2E database before the suite runs and recreate the admin account.
 *
 * @returns {Promise<void>} resolves after the database is ready
 */
export default async function globalSetup() {
  const manage = ["run", "python", "backend/manage.py"];
  execFileSync("uv", [...manage, "migrate"], {
    cwd: repoRoot,
    env: E2E_ENV,
    stdio: "inherit",
  });
  execFileSync("uv", [...manage, "flush", "--no-input"], {
    cwd: repoRoot,
    env: E2E_ENV,
    stdio: "inherit",
  });
  execFileSync(
    "uv",
    [
      ...manage,
      "create_admin",
      "--email",
      ADMIN_EMAIL,
      "--password",
      ADMIN_PASSWORD,
    ],
    {
      cwd: repoRoot,
      env: E2E_ENV,
      stdio: "inherit",
    },
  );
}
