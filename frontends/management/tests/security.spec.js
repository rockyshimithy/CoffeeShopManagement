import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, request, test } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  API_ORIGIN,
  WEB_ORIGIN,
  createAdminSession,
  recordMovement,
  seedAccount,
  seedEmployee,
  seedProduct,
  seedShift,
  seedStore,
  signIn,
  uniqueSuffix,
} from "./helpers.js";

const TEST_DIR = dirname(fileURLToPath(import.meta.url));
const MANAGEMENT_DIR = resolve(TEST_DIR, "..");
const REPO_ROOT = resolve(MANAGEMENT_DIR, "..", "..");
const BUILD_SCRIPT = join(MANAGEMENT_DIR, "build.mjs");
const SERVE_SCRIPT = join(MANAGEMENT_DIR, "serve.mjs");
const INVALID_ORIGIN_DIAGNOSTIC =
  "Invalid MANAGEMENT_API_ORIGIN: expected one exact origin (http or https, one host, optional port, no path, trailing slash, query, fragment, user info, or wildcard).";
const CONFIG_ERROR_MESSAGE =
  "Invalid MANAGEMENT_CONFIG.apiOrigin: expected one exact origin (http or https, one host, optional port, no path, trailing slash, query, fragment, user info, or wildcard).";
const SERVER_ERROR_MESSAGE =
  "The server could not complete the request. Select Retry to try again.";
const CONNECTION_ERROR_MESSAGE =
  "Cannot reach the server. Check your connection and select Retry.";
const EXPECTED_CSP_HEADER =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; " +
  `connect-src ${API_ORIGIN}; font-src 'self'; base-uri 'none'; ` +
  "form-action 'self'; frame-ancestors 'none'; object-src 'none'";
const EXPECTED_CSP_META =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; " +
  `connect-src ${API_ORIGIN}; font-src 'self'; base-uri 'none'; ` +
  "form-action 'self'; object-src 'none'";

/**
 * Open one hash route and wait until its initial load status is hidden.
 *
 * @param {import("@playwright/test").Page} page browser page
 * @param {string} hash target hash route
 * @param {string} name route name used by the data-route attribute
 * @returns {Promise<void>} resolves when the route has mounted and loaded
 */
async function openRoute(page, hash, name) {
  await page.evaluate((target) => {
    window.location.hash = target;
  }, hash);
  await expect(page.locator(`[data-route="${name}"]`)).toBeVisible();
  await page.waitForFunction(() => {
    const nodes = document.querySelectorAll("main [data-loading]");
    return Array.from(nodes).every((node) => node.hidden);
  });
}

/**
 * Return the Monday 00:00 UTC of the week containing a date.
 *
 * @param {Date} [date] reference date
 * @returns {Date} Monday 00:00 UTC
 */
function mondayOfWeek(date = new Date()) {
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - daysSinceMonday,
    ),
  );
}

/**
 * Seed one account with a chosen role and store list.
 *
 * @param {import("@playwright/test").APIRequestContext} api admin request context
 * @param {string} token admin bearer token
 * @param {string} role account role
 * @returns {Promise<{ email: string, password: string }>} seeded credentials
 */
async function seedStaff(api, token, role) {
  const email = `${role.toLowerCase()}-security-${uniqueSuffix()}@example.com`;
  const password = "security-password-123";
  await seedAccount(api, token, {
    email,
    password,
    role,
    store_ids: [],
    first_name: "No",
    last_name: "Store",
  });
  return { email, password };
}

/**
 * List every file under a directory as sorted relative paths.
 *
 * @param {string} root directory to walk
 * @param {string} [base] prefix removed from returned paths
 * @returns {string[]} sorted relative file paths
 */
function listFiles(root, base = root) {
  const results = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const full = join(root, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFiles(full, base));
    } else if (entry.isFile()) {
      results.push(full.slice(base.length + 1));
    }
  }
  return results.sort();
}

/**
 * Run one screen-load retry scenario and assert no request loop occurs.
 *
 * @param {import("@playwright/test").Page} page browser page
 * @param {"network" | "server"} mode failure mode to inject
 * @param {string} expectedMessage expected alert text
 * @returns {Promise<void>} resolves after the retry succeeds once
 */
async function runScreenLoadRetry(page, mode, expectedMessage) {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  let listRequests = 0;
  let failing = true;
  await page.route(/\/api\/stores\//, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "GET" && url.searchParams.get("page") === "1") {
      listRequests += 1;
      if (failing) {
        if (mode === "network") {
          await route.abort("failed");
        } else {
          await route.fulfill({
            status: 500,
            contentType: "application/json",
            headers: { "access-control-allow-origin": WEB_ORIGIN },
            body: JSON.stringify({ detail: "boom" }),
          });
        }
        return;
      }
    }
    await route.continue();
  });
  await page.evaluate(() => {
    window.location.hash = "#/stores";
  });
  await expect(page.locator("[data-error]")).toHaveText(expectedMessage);
  const retry = page.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();
  const afterError = listRequests;
  expect(afterError).toBeGreaterThan(0);
  await page.waitForTimeout(1000);
  expect(listRequests).toBe(afterError);
  failing = false;
  await retry.click();
  await expect(page.locator("[data-error]")).toBeHidden();
  await expect(page.locator("table thead th").first()).toBeVisible();
  expect(listRequests).toBe(afterError + 1);
  await page.waitForTimeout(500);
  expect(listRequests).toBe(afterError + 1);
}

test("the deployed page carries the full CSP header and the meta fallback", async ({
  page,
}) => {
  const response = await page.goto("/");
  expect(response).not.toBeNull();
  const headers = response.headers();
  expect(headers["content-security-policy"]).toBe(EXPECTED_CSP_HEADER);
  const meta = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute("content");
  expect(meta).toBe(EXPECTED_CSP_META);
  expect(meta).not.toContain("frame-ancestors");
});

test("normal flows use only the two configured origins with zero third-party requests and no console or CSP violations", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations.push(
        `${event.violatedDirective} ${event.blockedURI}`,
      );
    });
  });
  const thirdParty = [];
  const seenOrigins = new Set();
  const consoleErrors = [];
  const pageErrors = [];
  page.on("request", (req) => {
    const origin = new URL(req.url()).origin;
    seenOrigins.add(origin);
    if (origin !== WEB_ORIGIN && origin !== API_ORIGIN) {
      thirdParty.push(req.url());
    }
  });
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  const routes = [
    ["#/profile", "profile"],
    ["#/shifts", "shifts"],
    ["#/stock", "stock"],
    ["#/waste", "waste"],
    ["#/activity", "activity"],
    ["#/employees", "employees"],
    ["#/accounts", "accounts"],
    ["#/stores", "stores"],
    ["#/orders", "orders"],
  ];
  for (const [hash, name] of routes) {
    await openRoute(page, hash, name);
  }
  expect(thirdParty).toEqual([]);
  expect([...seenOrigins].sort()).toEqual([API_ORIGIN, WEB_ORIGIN].sort());
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  const violations = await page.evaluate(() => window.__cspViolations);
  expect(violations).toEqual([]);
});

test("every API request sends no Cookie header and the browser stores no cookies", async ({
  page,
}) => {
  /** @type {Array<{ method: string, path: string, hasCookie: boolean, authorization: string }>} */
  const apiRequests = [];
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (url.origin !== API_ORIGIN) {
      return;
    }
    const headers = req.headers();
    const headerNames = Object.keys(headers);
    apiRequests.push({
      method: req.method(),
      path: url.pathname,
      hasCookie: headerNames.some((name) => name.toLowerCase() === "cookie"),
      authorization:
        headers.authorization ??
        headers.Authorization ??
        "",
    });
  });
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await openRoute(page, "#/stores", "stores");
  let firstOrders = true;
  await page.route(/\/api\/orders\//, async (route) => {
    if (route.request().method() === "GET" && firstOrders) {
      firstOrders = false;
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        headers: { "access-control-allow-origin": WEB_ORIGIN },
        body: JSON.stringify({ detail: "Expired" }),
      });
      return;
    }
    await route.continue();
  });
  await openRoute(page, "#/orders", "orders");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/#\/sign-in/);
  expect(apiRequests.some((entry) => entry.path === "/api/auth/login/")).toBe(
    true,
  );
  expect(apiRequests.some((entry) => entry.path === "/api/auth/refresh/")).toBe(
    true,
  );
  expect(apiRequests.some((entry) => entry.path === "/api/auth/logout/")).toBe(
    true,
  );
  expect(apiRequests.some((entry) => entry.path === "/api/orders/")).toBe(true);
  for (const entry of apiRequests) {
    expect(entry.hasCookie).toBe(false);
  }
  for (const entry of apiRequests) {
    if (
      entry.path === "/api/auth/login/" ||
      entry.path === "/api/auth/refresh/" ||
      entry.path === "/api/auth/logout/"
    ) {
      expect(entry.authorization).toBe("");
    }
  }
  expect(await page.context().cookies()).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe("");
});

test("markup characters in seeded names render literally on every screen with no inserted element or script execution", async ({
  page,
}) => {
  const token = Math.random().toString(36).slice(2, 7);
  const storeName = `0 <b>St</b>"<script>x</script> ${token}`;
  const productName = `0 <b>Pr</b>"<script>x</script> ${token}`;
  const accountFirst = "<b>Ada</b>";
  const accountLast = `"<script>x</script> ${token}`;
  const note =
    `<script>window.__pwned=1</script>` +
    `<img src=x onerror="window.__pwned=1"> "<b>n</b>" ${token}`;
  const fullName = `${accountFirst} ${accountLast}`;
  const admin = await createAdminSession();
  let stockId = "";
  let employee = null;
  let store = null;
  try {
    store = await seedStore(admin.api, admin.token, {
      name: storeName,
      address: '<b>12</b> "Street"',
    });
    const markup = await seedAccount(admin.api, admin.token, {
      email: `0-markup-${token}@example.com`,
      password: "markup-password-123",
      role: "ADMIN",
      store_ids: [String(store.id)],
      first_name: accountFirst,
      last_name: accountLast,
    });
    employee = await seedEmployee(admin.api, admin.token, {
      user_id: String(markup.id),
      hire_date: "2099-12-31",
    });
    const monday = mondayOfWeek();
    const start = new Date(monday.getTime() + 10 * 3600000).toISOString();
    const end = new Date(monday.getTime() + 14 * 3600000).toISOString();
    await seedShift(admin.api, admin.token, {
      employee_id: String(employee.id),
      store_id: String(store.id),
      starts_at: start,
      ends_at: end,
    });
    const product = await seedProduct(admin.api, admin.token, {
      name: productName,
      unit: "bag",
      price: "12.50",
    });
    await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      type: "RECEIVED",
      quantity: "5",
    });
    const waste = await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      type: "WASTE",
      quantity: "1",
      note,
    });
    stockId = String(waste.stock.id);
    await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "ONLINE",
      type: "RECEIVED",
      quantity: "10",
    });
    const publicApi = await request.newContext({ baseURL: API_ORIGIN });
    try {
      const orderResponse = await publicApi.post("/api/public/orders/", {
        data: { items: [{ product_id: String(product.id), quantity: 1 }] },
      });
      expect(orderResponse.ok()).toBe(true);
    } finally {
      await publicApi.dispose();
    }
    await signIn(page, `0-markup-${token}@example.com`, "markup-password-123");

    /**
     * Assert one screen shows the text literally with no injected elements.
     *
     * @param {string[]} expected literal strings that must appear
     * @returns {Promise<void>} resolves after the visible checks
     */
    async function assertLiteral(expected) {
      const text = await page.locator("main").innerText();
      for (const value of expected) {
        expect(text).toContain(value);
      }
      expect(
        await page.locator("main b, main script, main img").count(),
      ).toBe(0);
      expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
    }

    const summaryText = await page.locator("[data-user-summary]").innerText();
    expect(summaryText).toContain(fullName);
    expect(
      await page.locator("[data-user-summary] b, [data-user-summary] script").count(),
    ).toBe(0);

    await openRoute(page, "#/profile", "profile");
    await expect(page.getByLabel("First name")).toHaveValue(accountFirst);
    await expect(page.getByLabel("Last name")).toHaveValue(accountLast);
    expect(await page.evaluate(() => window.__pwned)).toBeUndefined();

    await openRoute(page, "#/stores", "stores");
    await page.getByLabel("Name").fill(token);
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(
      page.locator("table tbody tr").filter({ hasText: token }),
    ).not.toHaveCount(0);
    await assertLiteral([storeName]);

    await openRoute(page, "#/accounts", "accounts");
    await page.locator("#filter-store").selectOption(String(store.id));
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(
      page.locator("table tbody tr").filter({ hasText: token }),
    ).not.toHaveCount(0);
    await assertLiteral([fullName, storeName]);

    await openRoute(page, "#/employees", "employees");
    await expect(
      page.locator("table tbody tr").filter({ hasText: token }),
    ).not.toHaveCount(0);
    await assertLiteral([fullName]);

    await openRoute(page, "#/shifts", "shifts");
    await page.locator("#filter-store").selectOption(String(store.id));
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(
      page.locator("table tbody tr").filter({ hasText: token }),
    ).not.toHaveCount(0);
    await assertLiteral([fullName, storeName]);

    await openRoute(page, "#/stock", "stock");
    await page.locator("#filter-store").selectOption(String(store.id));
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(
      page.locator("table tbody tr").filter({ hasText: token }),
    ).not.toHaveCount(0);
    await assertLiteral([productName, storeName]);

    await openRoute(page, `#/stock/${stockId}/history`, "stock-history");
    await expect(
      page.locator("table tbody tr").filter({ hasText: token }),
    ).not.toHaveCount(0);
    await assertLiteral([note]);

    await openRoute(page, "#/waste", "waste");
    await page.locator("#waste-store").selectOption(String(store.id));
    await page.getByRole("button", { name: "Run report" }).click();
    await expect(
      page.locator("table tbody tr").filter({ hasText: token }),
    ).not.toHaveCount(0);
    await assertLiteral([productName, storeName, note]);

    await openRoute(page, "#/activity", "activity");
    await page.locator("#filter-store").selectOption(String(store.id));
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(
      page.locator("table tbody tr").filter({ hasText: token }),
    ).not.toHaveCount(0);
    await assertLiteral([productName, storeName, note]);

    await openRoute(page, "#/orders", "orders");
    await expect(
      page.locator("table tbody tr").filter({ hasText: token }),
    ).not.toHaveCount(0);
    await assertLiteral([productName]);
  } finally {
    await admin.dispose();
  }
});

test("a missing or invalid MANAGEMENT_CONFIG.apiOrigin renders the configuration error with zero requests", async ({
  browser,
}) => {
  const cases = [
    { label: "missing", body: "globalThis.MANAGEMENT_CONFIG = {};" },
    {
      label: "invalid",
      body: 'globalThis.MANAGEMENT_CONFIG = Object.freeze({ apiOrigin: "http://127.0.0.1:8000/path" });',
    },
  ];
  for (const scenario of cases) {
    const context = await browser.newContext({ baseURL: WEB_ORIGIN });
    await context.addInitScript(() => {
      window.__fetchCalls = 0;
      window.__xhrCalls = 0;
      const originalFetch = window.fetch.bind(window);
      window.fetch = (...args) => {
        window.__fetchCalls += 1;
        return originalFetch(...args);
      };
      const originalOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function patchedOpen(...args) {
        window.__xhrCalls += 1;
        return originalOpen.apply(this, args);
      };
    });
    const page = await context.newPage();
    const apiRequests = [];
    page.on("request", (req) => {
      if (new URL(req.url()).origin === API_ORIGIN) {
        apiRequests.push(req.url());
      }
    });
    await page.route("**/config.js", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/javascript",
        body: scenario.body,
      });
    });
    await page.goto("/");
    await expect(page.locator("[data-error]")).toHaveText(
      CONFIG_ERROR_MESSAGE,
    );
    expect(apiRequests).toEqual([]);
    expect(await page.evaluate(() => window.__fetchCalls)).toBe(0);
    expect(await page.evaluate(() => window.__xhrCalls)).toBe(0);
    await context.close();
  }
});

test("an invalid origin fails the build with no usable config.js and fails the preview server", () => {
  const outDir = mkdtempSync(join(tmpdir(), "management-invalid-"));
  const build = spawnSync(
    process.execPath,
    [
      BUILD_SCRIPT,
      "--api-origin",
      "http://127.0.0.1:8000/path",
      "--out",
      outDir,
    ],
    { cwd: REPO_ROOT, encoding: "utf8" },
  );
  expect(build.status).not.toBe(0);
  expect(build.stderr.trim()).toBe(INVALID_ORIGIN_DIAGNOSTIC);
  expect(existsSync(join(outDir, "config.js"))).toBe(false);
  const serve = spawnSync(
    process.execPath,
    [SERVE_SCRIPT, "--api-origin", "ftp://127.0.0.1", "--port", "4999"],
    { cwd: REPO_ROOT, encoding: "utf8", timeout: 5000 },
  );
  expect(serve.status).not.toBe(0);
  expect(serve.stderr.trim()).toBe(INVALID_ORIGIN_DIAGNOSTIC);
});

test("the preview server returns 404 for traversal and unknown paths and 405 for other methods", async () => {
  const api = await request.newContext({ baseURL: WEB_ORIGIN });
  try {
    const root = await api.get("/");
    expect(root.status()).toBe(200);
    expect(root.headers()["content-security-policy"]).toBe(
      EXPECTED_CSP_HEADER,
    );
    const head = await api.head("/");
    expect(head.status()).toBe(200);
    const unknown = await api.get("/missing-file.txt");
    expect(unknown.status()).toBe(404);
    expect(unknown.headers()["content-security-policy"]).toBe(
      EXPECTED_CSP_HEADER,
    );
    for (const path of [
      "/..%2fpackage.json",
      "/%2e%2e%2fpackage.json",
      "/..%2f..%2fpackage.json",
    ]) {
      const response = await api.get(path);
      expect(response.status()).toBe(404);
    }
    const methodResults = await Promise.all([
      api.post("/", { data: "x" }),
      api.put("/index.html", { data: "x" }),
      api.delete("/"),
      api.fetch("/", { method: "PATCH" }),
    ]);
    for (const response of methodResults) {
      expect(response.status()).toBe(405);
      expect(response.headers()["content-security-policy"]).toBe(
        EXPECTED_CSP_HEADER,
      );
    }
  } finally {
    await api.dispose();
  }
});

test("a palette edit in the canonical token file plus rebuild changes only dist/palette.css", () => {
  const tempRoot = mkdtempSync(join(tmpdir(), "management-palette-"));
  cpSync(
    join(MANAGEMENT_DIR, "src"),
    join(tempRoot, "frontends", "management", "src"),
    { recursive: true },
  );
  cpSync(
    join(MANAGEMENT_DIR, "build.mjs"),
    join(tempRoot, "frontends", "management", "build.mjs"),
  );
  cpSync(
    join(REPO_ROOT, "design-tokens"),
    join(tempRoot, "design-tokens"),
    { recursive: true },
  );
  const buildScript = join(tempRoot, "frontends", "management", "build.mjs");
  const firstOut = join(tempRoot, "dist-one");
  const first = spawnSync(
    process.execPath,
    [buildScript, "--api-origin", API_ORIGIN, "--out", firstOut],
    { cwd: tempRoot, encoding: "utf8" },
  );
  expect(first.status).toBe(0);
  const palettePath = join(tempRoot, "design-tokens", "palette.css");
  const originalPalette = readFileSync(palettePath, "utf8");
  const originalHex = ["#", "F5B7A6"].join("");
  const replacementHex = ["#", "112233"].join("");
  const updatedPalette = originalPalette.replace(originalHex, replacementHex);
  expect(updatedPalette).not.toBe(originalPalette);
  writeFileSync(palettePath, updatedPalette, "utf8");
  const secondOut = join(tempRoot, "dist-two");
  const second = spawnSync(
    process.execPath,
    [buildScript, "--api-origin", API_ORIGIN, "--out", secondOut],
    { cwd: tempRoot, encoding: "utf8" },
  );
  expect(second.status).toBe(0);
  const firstFiles = listFiles(firstOut);
  const secondFiles = listFiles(secondOut);
  expect(secondFiles).toEqual(firstFiles);
  for (const relative of firstFiles) {
    const firstContent = readFileSync(join(firstOut, relative));
    const secondContent = readFileSync(join(secondOut, relative));
    if (relative === "palette.css") {
      expect(secondContent.toString("utf8")).toBe(updatedPalette);
      expect(secondContent.equals(firstContent)).toBe(false);
    } else {
      expect(secondContent.equals(firstContent)).toBe(true);
    }
  }
});

test("a screen load 5xx shows the server message with a manual Retry and no loop", async ({
  page,
}) => {
  await runScreenLoadRetry(page, "server", SERVER_ERROR_MESSAGE);
});

test("a screen load network failure shows the connection message with a manual Retry and no loop", async ({
  page,
}) => {
  await runScreenLoadRetry(page, "network", CONNECTION_ERROR_MESSAGE);
});

test("a signed-in user with no store assignments sees every allowed screen open with an empty state", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const barista = await seedStaff(admin.api, admin.token, "BARISTA");
    await signIn(page, barista.email, barista.password);
    await openRoute(page, "#/profile", "profile");
    await expect(page.locator("[data-error]")).toBeHidden();
    await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
    await expect(page.getByLabel("First name")).toBeVisible();
    const screens = [
      ["#/shifts", "shifts"],
      ["#/stock", "stock"],
      ["#/waste", "waste"],
      ["#/activity", "activity"],
      ["#/employees", "employees"],
      ["#/stores", "stores"],
    ];
    for (const [hash, name] of screens) {
      await openRoute(page, hash, name);
      await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
      await expect(page.locator("[data-empty]")).toBeVisible();
      await expect(page.locator("[data-error]")).toBeHidden();
    }
  } finally {
    await admin.dispose();
  }
});
