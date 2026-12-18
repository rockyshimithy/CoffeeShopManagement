import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  WEB_ORIGIN,
  apiCall,
  createAdminSession,
  recordCount,
  recordMovement,
  seedAccount,
  seedProduct,
  seedStore,
  signIn,
  uniqueSuffix,
} from "./helpers.js";

const STOCK_SCREEN = fileURLToPath(
  new URL("../src/screens/stock.js", import.meta.url),
);
const STOCK_HISTORY_SCREEN = fileURLToPath(
  new URL("../src/screens/stock-history.js", import.meta.url),
);
const WASTE_SCREEN = fileURLToPath(
  new URL("../src/screens/waste.js", import.meta.url),
);
const ACTIVITY_SCREEN = fileURLToPath(
  new URL("../src/screens/activity.js", import.meta.url),
);
const STOCK_HEADINGS = [
  "Product",
  "Unit",
  "Pool",
  "Store",
  "Current stock",
  "Last count",
  "Last event (UTC)",
  "Low",
  "Actions",
];
const HISTORY_HEADINGS = [
  "Kind",
  "Type",
  "Quantity",
  "Counted",
  "By",
  "At (UTC)",
  "Note",
];
const WASTE_EVENT_HEADINGS = [
  "At (UTC)",
  "Product",
  "Unit",
  "Store",
  "Pool",
  "Quantity",
  "By",
  "Note",
];
const WASTE_TOTAL_HEADINGS = ["Product", "Unit", "Total", "Events"];
const ACTIVITY_HEADINGS = [
  "At (UTC)",
  "Product",
  "Kind",
  "Type",
  "Quantity",
  "Counted",
  "Store",
  "Pool",
  "By",
  "Note",
];

/**
 * Seed one active account with a unique email and return its credentials.
 *
 * @param {import("@playwright/test").APIRequestContext} api admin request context
 * @param {string} token admin bearer token
 * @param {string} role account role
 * @param {string[]} storeIds assigned store ids
 * @returns {Promise<{ account: Record<string, unknown>, email: string, password: string }>} seeded account details
 */
async function seedStaffAccount(api, token, role, storeIds) {
  const email = `${role.toLowerCase()}-${uniqueSuffix()}@example.com`;
  const password = "inventory-password-123";
  const account = await seedAccount(api, token, {
    email,
    password,
    role,
    store_ids: storeIds,
    first_name: role,
    last_name: "Tester",
  });
  return { account, email, password };
}

/**
 * Return whether a request is one GET to the stock list route.
 *
 * @param {import("@playwright/test").Request} req intercepted request
 * @returns {boolean} true for a GET /api/stock/ request
 */
function isStockListRequest(req) {
  if (req.method() !== "GET") {
    return false;
  }
  return new URL(req.url()).pathname === "/api/stock/";
}

/**
 * Wait for one filtered stock list request.
 *
 * @param {import("@playwright/test").Request} req intercepted request
 * @param {string} storeId store filter id
 * @returns {boolean} true when the request matches the store filter
 */
function isFilteredStockRequest(req, storeId) {
  if (!isStockListRequest(req)) {
    return false;
  }
  return new URL(req.url()).searchParams.get("store") === storeId;
}

/**
 * Return the current UTC date as a YYYY-MM-DD string.
 *
 * @returns {string} current UTC date text
 */
function todayUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Return whether a request is one GET to the waste report route.
 *
 * @param {import("@playwright/test").Request} req intercepted request
 * @returns {boolean} true for a GET /api/stock/waste/ request
 */
function isWasteRequest(req) {
  if (req.method() !== "GET") {
    return false;
  }
  return new URL(req.url()).pathname === "/api/stock/waste/";
}

/**
 * Return whether a request is one GET to the activity feed route.
 *
 * @param {import("@playwright/test").Request} req intercepted request
 * @returns {boolean} true for a GET /api/stock/activity/ request
 */
function isActivityRequest(req) {
  if (req.method() !== "GET") {
    return false;
  }
  return new URL(req.url()).pathname === "/api/stock/activity/";
}

test("stock list shows the contract columns with paging and keeps store and pool filters across pages", async ({
  page,
}) => {
  test.skip(!existsSync(STOCK_SCREEN), "stock screen lands in T034");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 Stock Store ${uniqueSuffix()}`,
    });
    const products = [];
    for (let index = 0; index < 21; index += 1) {
      const product = await seedProduct(admin.api, admin.token, {
        name: `00 Stock Product ${index} ${uniqueSuffix()}`,
        unit: "kg",
      });
      products.push(product);
      await recordMovement(admin.api, admin.token, {
        product: product.id,
        pool: "BRANCH",
        store: store.id,
        type: "RECEIVED",
        quantity: "5",
      });
    }
    const firstProduct = products[0];
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/stock";
    });
    await expect(page.locator("table thead th")).toHaveText(STOCK_HEADINGS);
    await expect(
      page.locator("#filter-store option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await page
      .locator("#filter-store")
      .selectOption({ label: String(store.name) });
    await page.locator("#filter-pool").selectOption("BRANCH");
    await Promise.all([
      page.waitForRequest(
        (req) =>
          isFilteredStockRequest(req, String(store.id)) &&
          new URL(req.url()).searchParams.get("pool") === "BRANCH",
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(page.locator(".pager-label")).toHaveText("Page 1 of 2");
    await expect(page.locator("table tbody tr")).toHaveCount(20);
    await Promise.all([
      page.waitForRequest((req) => {
        if (!isStockListRequest(req)) {
          return false;
        }
        const params = new URL(req.url()).searchParams;
        return (
          params.get("store") === String(store.id) &&
          params.get("pool") === "BRANCH" &&
          params.get("page") === "2"
        );
      }),
      page.getByRole("button", { name: "Next" }).click(),
    ]);
    await expect(page.locator(".pager-label")).toHaveText("Page 2 of 2");
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    await page
      .locator("#filter-product")
      .selectOption({ label: String(firstProduct.name) });
    await Promise.all([
      page.waitForRequest((req) => {
        if (!isStockListRequest(req)) {
          return false;
        }
        const params = new URL(req.url()).searchParams;
        return (
          params.get("store") === String(store.id) &&
          params.get("pool") === "BRANCH" &&
          params.get("product") === String(firstProduct.id) &&
          params.get("page") === "1"
        );
      }),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    const row = page.locator("table tbody tr");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(String(firstProduct.name));
    await expect(row.locator("td").nth(2)).toHaveText("BRANCH");
    await expect(row.locator("td").nth(3)).toHaveText(String(store.name));
  } finally {
    await admin.dispose();
  }
});

test("low stock shows only low rows in API order and an empty state when none exist", async ({
  page,
}) => {
  test.skip(!existsSync(STOCK_SCREEN), "stock screen lands in T034");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 Low Store ${uniqueSuffix()}`,
    });
    const bigShortage = await seedProduct(admin.api, admin.token, {
      name: `0 !Big shortage ${uniqueSuffix()}`,
      low_stock_threshold: "10",
    });
    const smallShortage = await seedProduct(admin.api, admin.token, {
      name: `0 !Small shortage ${uniqueSuffix()}`,
      low_stock_threshold: "5",
    });
    const healthy = await seedProduct(admin.api, admin.token, {
      name: `0 !Healthy item ${uniqueSuffix()}`,
      low_stock_threshold: "5",
    });
    await recordMovement(admin.api, admin.token, {
      product: bigShortage.id,
      pool: "BRANCH",
      store: store.id,
      type: "RECEIVED",
      quantity: "4",
    });
    await recordMovement(admin.api, admin.token, {
      product: smallShortage.id,
      pool: "BRANCH",
      store: store.id,
      type: "RECEIVED",
      quantity: "3",
    });
    await recordMovement(admin.api, admin.token, {
      product: healthy.id,
      pool: "BRANCH",
      store: store.id,
      type: "RECEIVED",
      quantity: "10",
    });
    const emptyStore = await seedStore(admin.api, admin.token, {
      name: `0 No Low Store ${uniqueSuffix()}`,
    });
    const notLow = await seedProduct(admin.api, admin.token, {
      name: `0 !Not low item ${uniqueSuffix()}`,
      low_stock_threshold: "5",
    });
    await recordMovement(admin.api, admin.token, {
      product: notLow.id,
      pool: "BRANCH",
      store: emptyStore.id,
      type: "RECEIVED",
      quantity: "10",
    });
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/stock";
    });
    await page.getByRole("button", { name: "Low stock" }).click();
    await expect(
      page.locator("#filter-store option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await page
      .locator("#filter-store")
      .selectOption({ label: String(store.name) });
    await Promise.all([
      page.waitForRequest(
        (req) =>
          new URL(req.url()).pathname === "/api/stock/low/" &&
          new URL(req.url()).searchParams.get("store") === String(store.id),
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    const rows = page.locator("table tbody tr");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText(String(bigShortage.name));
    await expect(rows.nth(1)).toContainText(String(smallShortage.name));
    await expect(rows.nth(0).locator("td").nth(7)).toHaveText("Low");
    await expect(
      page.locator("table tbody tr", { hasText: String(healthy.name) }),
    ).toHaveCount(0);
    await page
      .locator("#filter-store")
      .selectOption({ label: String(emptyStore.name) });
    await Promise.all([
      page.waitForRequest(
        (req) =>
          new URL(req.url()).pathname === "/api/stock/low/" &&
          new URL(req.url()).searchParams.get("store") ===
            String(emptyStore.id),
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(page.locator("[data-empty]")).toBeVisible();
    await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
    await expect(page.locator("table tbody tr")).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("a manager records a delivery, waste with a note, and a count, and the row updates from the API response", async ({
  page,
}) => {
  test.skip(!existsSync(STOCK_SCREEN), "stock screen lands in T034");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 Record Store ${uniqueSuffix()}`,
    });
    const product = await seedProduct(admin.api, admin.token, {
      name: `0 !Movement Item ${uniqueSuffix()}`,
      unit: "kg",
    });
    const manager = await seedStaffAccount(admin.api, admin.token, "MANAGER", [
      String(store.id),
    ]);
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/stock";
    });
    await expect(
      page.locator("#filter-store option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await page
      .locator("#filter-store")
      .selectOption({ label: String(store.name) });
    await Promise.all([
      page.waitForRequest((req) =>
        isFilteredStockRequest(req, String(store.id)),
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(page.locator("[data-empty]")).toBeVisible();

    await page
      .locator("[data-record-actions]")
      .getByRole("button", { name: "Record movement" })
      .click();
    const movementForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Record movement" }) });
    await expect(movementForm).toBeVisible();
    await movementForm
      .getByLabel("Product")
      .selectOption({ label: String(product.name) });
    await movementForm
      .getByLabel("Store")
      .selectOption({ label: String(store.name) });
    await movementForm.getByLabel("Type").selectOption("RECEIVED");
    await movementForm.getByLabel("Quantity").fill("10");
    await movementForm
      .getByRole("button", { name: "Record movement" })
      .click();
    await expect(page.locator("[data-status]")).toBeVisible();
    const row = page.locator("table tbody tr", {
      hasText: String(product.name),
    });
    await expect(row).toHaveCount(1);
    await expect(row.locator("td").nth(4)).toHaveText("10");

    await row.getByRole("button", { name: "Record movement" }).click();
    const wasteForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Record movement" }) });
    await expect(wasteForm.getByLabel("Product")).toHaveValue(
      String(product.id),
    );
    await wasteForm.getByLabel("Type").selectOption("WASTE");
    await wasteForm.getByLabel("Quantity").fill("2");
    await wasteForm.getByLabel("Note").fill("spilled on floor");
    await wasteForm
      .getByRole("button", { name: "Record movement" })
      .click();
    await expect(row.locator("td").nth(4)).toHaveText("8");

    await row.getByRole("button", { name: "Record count" }).click();
    const countForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Record count" }) });
    await countForm.getByLabel("Counted").fill("7");
    await countForm.getByLabel("Note").fill("shelf count");
    await countForm.getByRole("button", { name: "Record count" }).click();
    await expect(row.locator("td").nth(4)).toHaveText("7");
    await expect(row.locator("td").nth(5)).toHaveText("7");
    await expect(page.locator("[data-status]")).toBeVisible();
  } finally {
    await admin.dispose();
  }
});

test("a blank waste note, insufficient stock, and an earlier instant show the API message and keep the input and number", async ({
  page,
}) => {
  test.skip(!existsSync(STOCK_SCREEN), "stock screen lands in T034");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 Refusal Store ${uniqueSuffix()}`,
    });
    const product = await seedProduct(admin.api, admin.token, {
      name: `0 !Refusal Item ${uniqueSuffix()}`,
    });
    await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      type: "RECEIVED",
      quantity: "10",
    });
    await recordCount(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      counted: "10",
      note: "baseline",
    });
    const manager = await seedStaffAccount(admin.api, admin.token, "MANAGER", [
      String(store.id),
    ]);
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/stock";
    });
    await expect(
      page.locator("#filter-store option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await page
      .locator("#filter-store")
      .selectOption({ label: String(store.name) });
    await Promise.all([
      page.waitForRequest((req) =>
        isFilteredStockRequest(req, String(store.id)),
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    const row = page.locator("table tbody tr", {
      hasText: String(product.name),
    });
    await expect(row.locator("td").nth(4)).toHaveText("10");
    await row.getByRole("button", { name: "Record movement" }).click();
    const form = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Record movement" }) });
    await expect(form).toBeVisible();

    await form.getByLabel("Type").selectOption("WASTE");
    await form.getByLabel("Quantity").fill("1");
    await form.getByLabel("Note").fill("");
    await form.getByRole("button", { name: "Record movement" }).click();
    await expect(page.locator('[data-field-error="note"]')).toContainText(
      "Waste needs a note.",
    );
    await expect(form).toBeVisible();
    await expect(form.getByLabel("Quantity")).toHaveValue("1");
    await expect(form.getByLabel("Type")).toHaveValue("WASTE");
    await expect(row.locator("td").nth(4)).toHaveText("10");

    await form.getByLabel("Note").fill("too much");
    await form.getByLabel("Quantity").fill("999");
    await form.getByRole("button", { name: "Record movement" }).click();
    await expect(page.locator('[data-field-error="quantity"]')).toContainText(
      "There is not enough stock for this movement. Record a count first.",
    );
    await expect(form.getByLabel("Quantity")).toHaveValue("999");
    await expect(form.getByLabel("Note")).toHaveValue("too much");
    await expect(row.locator("td").nth(4)).toHaveText("10");

    await form.getByLabel("Type").selectOption("RECEIVED");
    await form.getByLabel("Quantity").fill("1");
    await form.getByLabel("At (UTC)").fill("2020-01-01T00:00");
    await form.getByRole("button", { name: "Record movement" }).click();
    await expect(page.locator('[data-field-error="at"]')).toContainText(
      "The instant is earlier than the newest count of this stock.",
    );
    await expect(form.getByLabel("At (UTC)")).toHaveValue("2020-01-01T00:00");
    await expect(row.locator("td").nth(4)).toHaveText("10");
  } finally {
    await admin.dispose();
  }
});

test("a branch pool never offers SOLD and the online pool choice is only offered to ADMIN and REGIONAL_MANAGER", async ({
  page,
}) => {
  test.skip(!existsSync(STOCK_SCREEN), "stock screen lands in T034");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 Pool Store ${uniqueSuffix()}`,
    });
    const manager = await seedStaffAccount(admin.api, admin.token, "MANAGER", [
      String(store.id),
    ]);
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/stock";
    });
    await page
      .locator("[data-record-actions]")
      .getByRole("button", { name: "Record movement" })
      .click();
    const managerForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Record movement" }) });
    await expect(managerForm).toBeVisible();
    const managerPools = await managerForm
      .getByLabel("Pool")
      .locator("option")
      .allTextContents();
    expect(managerPools).toEqual(["BRANCH"]);
    const branchTypes = await managerForm
      .getByLabel("Type")
      .locator("option")
      .allTextContents();
    expect(branchTypes).not.toContain("SOLD");
    expect(new Set(branchTypes)).toEqual(new Set(["RECEIVED", "WASTE"]));
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/#\/sign-in/);

    const regional = await seedStaffAccount(
      admin.api,
      admin.token,
      "REGIONAL_MANAGER",
      [],
    );
    await signIn(page, regional.email, regional.password);
    await page.evaluate(() => {
      window.location.hash = "#/stock";
    });
    await page
      .locator("[data-record-actions]")
      .getByRole("button", { name: "Record movement" })
      .click();
    const regionalForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Record movement" }) });
    await expect(regionalForm).toBeVisible();
    const regionalPools = await regionalForm
      .getByLabel("Pool")
      .locator("option")
      .allTextContents();
    expect(new Set(regionalPools)).toEqual(new Set(["BRANCH", "ONLINE"]));
    await regionalForm.getByLabel("Pool").selectOption("ONLINE");
    const onlineTypes = await regionalForm
      .getByLabel("Type")
      .locator("option")
      .allTextContents();
    expect(new Set(onlineTypes)).toEqual(
      new Set(["RECEIVED", "SOLD", "WASTE"]),
    );
    await expect(regionalForm.getByLabel("Store")).toBeHidden();
    await regionalForm.getByLabel("Pool").selectOption("BRANCH");
    await expect(
      regionalForm.getByLabel("Type").locator("option", { hasText: "SOLD" }),
    ).toHaveCount(0);
    await expect(regionalForm.getByLabel("Store")).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/#\/sign-in/);

    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/stock";
    });
    await page
      .locator("[data-record-actions]")
      .getByRole("button", { name: "Record movement" })
      .click();
    const adminForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Record movement" }) });
    await expect(adminForm).toBeVisible();
    const adminPools = await adminForm
      .getByLabel("Pool")
      .locator("option")
      .allTextContents();
    expect(new Set(adminPools)).toEqual(new Set(["BRANCH", "ONLINE"]));
  } finally {
    await admin.dispose();
  }
});

test("the count form carries no type or quantity field", async ({ page }) => {
  test.skip(!existsSync(STOCK_SCREEN), "stock screen lands in T034");
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.evaluate(() => {
    window.location.hash = "#/stock";
  });
  await page
    .locator("[data-record-actions]")
    .getByRole("button", { name: "Record count" })
    .click();
  const form = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Record count" }) });
  await expect(form).toBeVisible();
  for (const label of ["Product", "Pool", "Store", "Counted", "Note", "At (UTC)"]) {
    await expect(form.getByLabel(label, { exact: true })).toHaveCount(1);
  }
  await expect(form.getByLabel("Type")).toHaveCount(0);
  await expect(form.getByLabel("Quantity")).toHaveCount(0);
});

test("a barista reads stock, low stock, and history with no movement or count control", async ({
  page,
}) => {
  test.skip(
    !existsSync(STOCK_SCREEN) || !existsSync(STOCK_HISTORY_SCREEN),
    "stock screens land in T034 and T035",
  );
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 Read Store ${uniqueSuffix()}`,
    });
    const product = await seedProduct(admin.api, admin.token, {
      name: `0 !Read Item ${uniqueSuffix()}`,
    });
    const movement = await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      type: "RECEIVED",
      quantity: "6",
    });
    const barista = await seedStaffAccount(
      admin.api,
      admin.token,
      "BARISTA",
      [String(store.id)],
    );
    await signIn(page, barista.email, barista.password);
    await page.evaluate(() => {
      window.location.hash = "#/stock";
    });
    await expect(
      page.locator("#filter-store option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await page
      .locator("#filter-store")
      .selectOption({ label: String(store.name) });
    await Promise.all([
      page.waitForRequest((req) =>
        isFilteredStockRequest(req, String(store.id)),
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    const row = page.locator("table tbody tr", {
      hasText: String(product.name),
    });
    await expect(row).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: "Record movement" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Record count" }),
    ).toHaveCount(0);
    await expect(row.getByRole("link", { name: "History" })).toHaveCount(1);

    await page.getByRole("button", { name: "Low stock" }).click();
    await expect(page.locator("[data-empty]")).toBeVisible();
    await expect(
      page.locator("table tbody tr", { hasText: String(product.name) }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Record movement" }),
    ).toHaveCount(0);

    await page.evaluate((id) => {
      window.location.hash = `#/stock/${id}/history`;
    }, String(movement.stock.id));
    await expect(
      page.getByRole("heading", { name: "Stock history" }),
    ).toBeVisible();
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: "Record movement" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Record count" }),
    ).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("stock history shows the contract columns newest first with paging and a count row shows the counted value", async ({
  page,
}) => {
  test.skip(!existsSync(STOCK_HISTORY_SCREEN), "stock history screen lands in T035");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 History Store ${uniqueSuffix()}`,
    });
    const product = await seedProduct(admin.api, admin.token, {
      name: `0 !History Item ${uniqueSuffix()}`,
    });
    const count = await recordCount(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      counted: "5",
      note: "opening count",
      at: "2026-01-01T00:00:00Z",
    });
    for (let index = 1; index <= 20; index += 1) {
      const minute = String(index).padStart(2, "0");
      await recordMovement(admin.api, admin.token, {
        product: product.id,
        pool: "BRANCH",
        store: store.id,
        type: "RECEIVED",
        quantity: "1",
        at: `2026-01-01T00:${minute}:00Z`,
      });
    }
    const stockId = String(count.stock.id);
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate((id) => {
      window.location.hash = `#/stock/${id}/history`;
    }, stockId);
    await expect(
      page.getByRole("heading", { name: "Stock history" }),
    ).toBeVisible();
    await expect(page.locator("table thead th")).toHaveText(HISTORY_HEADINGS);
    await expect(page.locator(".pager-label")).toHaveText("Page 1 of 2");
    await expect(page.locator("table tbody tr")).toHaveCount(20);
    await expect(
      page.locator("table tbody tr").first().locator("td").nth(5),
    ).toHaveText("2026-01-01T00:20:00.000Z");
    await Promise.all([
      page.waitForRequest(
        (req) =>
          new URL(req.url()).pathname === `/api/stock/${stockId}/events/` &&
          new URL(req.url()).searchParams.get("page") === "2",
      ),
      page.getByRole("button", { name: "Next" }).click(),
    ]);
    await expect(page.locator(".pager-label")).toHaveText("Page 2 of 2");
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    const countRow = page.locator("table tbody tr").first();
    await expect(countRow.locator("td").nth(0)).toHaveText("COUNT");
    await expect(countRow.locator("td").nth(1)).toHaveText("");
    await expect(countRow.locator("td").nth(2)).toHaveText("");
    await expect(countRow.locator("td").nth(3)).toHaveText("5");
    await expect(countRow.locator("td").nth(6)).toHaveText("opening count");
    await page.getByRole("link", { name: "Back to stock" }).click();
    await expect(page).toHaveURL(/#\/stock$/);
    await expect(page.getByRole("button", { name: "Stock list" })).toBeVisible();
  } finally {
    await admin.dispose();
  }
});

test("a stock history outside the actor's stores shows the API forbidden message and no rows", async ({
  page,
}) => {
  test.skip(!existsSync(STOCK_HISTORY_SCREEN), "stock history screen lands in T035");
  const admin = await createAdminSession();
  try {
    const storeA = await seedStore(admin.api, admin.token);
    const storeB = await seedStore(admin.api, admin.token);
    const product = await seedProduct(admin.api, admin.token);
    const movement = await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: storeB.id,
      type: "RECEIVED",
      quantity: "5",
    });
    const manager = await seedStaffAccount(admin.api, admin.token, "MANAGER", [
      String(storeA.id),
    ]);
    await signIn(page, manager.email, manager.password);
    await page.evaluate((id) => {
      window.location.hash = `#/stock/${id}/history`;
    }, String(movement.stock.id));
    await expect(page.locator("[data-error]")).toContainText(
      "This record is outside your store access.",
    );
    await expect(page.locator("table tbody tr")).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("the stock store and product selectors each load one bounded page with page_size=100", async ({
  page,
}) => {
  test.skip(!existsSync(STOCK_SCREEN), "stock screen lands in T034");
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.locator("table thead th")).toHaveText([
    "Employee",
    "Store",
    "Start (UTC)",
    "End (UTC)",
    "Actions",
  ]);
  const seen = [];
  page.on("request", (req) => {
    if (req.method() !== "GET") {
      return;
    }
    const path = new URL(req.url()).pathname;
    if (path === "/api/stores/" || path === "/api/products/") {
      seen.push(req.url());
    }
  });
  await page.evaluate(() => {
    window.location.hash = "#/stock";
  });
  await expect(page.locator("table thead th")).toHaveText(STOCK_HEADINGS);
  const storeRequests = seen.filter(
    (url) => new URL(url).pathname === "/api/stores/",
  );
  const productRequests = seen.filter(
    (url) => new URL(url).pathname === "/api/products/",
  );
  expect(storeRequests.length).toBe(1);
  expect(productRequests.length).toBe(1);
  for (const url of [...storeRequests, ...productRequests]) {
    const params = new URL(url).searchParams;
    expect(params.get("page_size")).toBe("100");
    expect(params.get("page")).toBeNull();
  }
});

test("the waste report defaults to the current UTC date and shows the filtered events, totals, and grand total", async ({
  page,
}) => {
  test.skip(!existsSync(WASTE_SCREEN), "waste screen lands in T037");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 Waste Store ${uniqueSuffix()}`,
    });
    const product = await seedProduct(admin.api, admin.token, {
      name: `0 Waste Item ${uniqueSuffix()}`,
      unit: "L",
    });
    await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      type: "RECEIVED",
      quantity: "100",
      at: "2026-03-15T08:00:00Z",
    });
    for (let index = 1; index <= 20; index += 1) {
      const minute = String(index).padStart(2, "0");
      await recordMovement(admin.api, admin.token, {
        product: product.id,
        pool: "BRANCH",
        store: store.id,
        type: "WASTE",
        quantity: "1",
        note: `waste ${index}`,
        at: `2026-03-15T10:${minute}:00Z`,
      });
    }
    await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      type: "WASTE",
      quantity: "2.75",
      note: "waste 21",
      at: "2026-03-15T10:21:00Z",
    });
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page.locator("table thead th")).toHaveText([
      "Employee",
      "Store",
      "Start (UTC)",
      "End (UTC)",
      "Actions",
    ]);
    const wasteRequests = [];
    page.on("request", (req) => {
      if (isWasteRequest(req)) {
        wasteRequests.push(req.url());
      }
    });
    await page.evaluate(() => {
      window.location.hash = "#/waste";
    });
    await expect.poll(() => wasteRequests.length).toBeGreaterThan(0);
    const today = todayUtcDate();
    const initial = new URL(wasteRequests[0]).searchParams;
    expect(initial.get("start")).toBe(`${today}T00:00:00.000Z`);
    expect(initial.get("end")).toBe(`${today}T23:59:59.999Z`);
    expect(initial.get("store")).toBeNull();
    expect(initial.get("product")).toBeNull();
    await expect(page.getByLabel("Start date (UTC)")).toHaveValue(today);
    await expect(page.getByLabel("End date (UTC)")).toHaveValue(today);
    await page.getByLabel("Start date (UTC)").fill("2026-03-15");
    await page.getByLabel("End date (UTC)").fill("2026-03-15");
    await expect(
      page.getByLabel("Store").locator("option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await page.getByLabel("Store").selectOption({ label: String(store.name) });
    await page
      .getByLabel("Product")
      .selectOption({ label: String(product.name) });
    const reportPromise = page.waitForRequest((req) => {
      if (!isWasteRequest(req)) {
        return false;
      }
      const params = new URL(req.url()).searchParams;
      return (
        params.get("start") === "2026-03-15T00:00:00.000Z" &&
        params.get("end") === "2026-03-15T23:59:59.999Z" &&
        params.get("store") === String(store.id) &&
        params.get("product") === String(product.id) &&
        params.get("page") === "1"
      );
    });
    await page.getByRole("button", { name: "Run report" }).click();
    await reportPromise;
    await expect(page.locator("[data-events-table] table thead th")).toHaveText(
      WASTE_EVENT_HEADINGS,
    );
    await expect(page.locator("[data-totals-table] table thead th")).toHaveText(
      WASTE_TOTAL_HEADINGS,
    );
    await expect(page.locator(".pager-label")).toHaveText("Page 1 of 2");
    const eventRows = page.locator("[data-events-table] table tbody tr");
    await expect(eventRows).toHaveCount(20);
    const firstRow = eventRows.first();
    await expect(firstRow.locator("td").nth(0)).toHaveText(
      "2026-03-15T10:21:00.000Z",
    );
    await expect(firstRow.locator("td").nth(1)).toHaveText(
      String(product.name),
    );
    await expect(firstRow.locator("td").nth(2)).toHaveText("L");
    await expect(firstRow.locator("td").nth(3)).toHaveText(
      String(store.name),
    );
    await expect(firstRow.locator("td").nth(4)).toHaveText("BRANCH");
    await expect(firstRow.locator("td").nth(5)).toHaveText("2.75");
    await expect(firstRow.locator("td").nth(7)).toHaveText("waste 21");
    const totalRow = page.locator("[data-totals-table] table tbody tr");
    await expect(totalRow).toHaveCount(1);
    await expect(totalRow.locator("td").nth(0)).toHaveText(
      String(product.name),
    );
    await expect(totalRow.locator("td").nth(1)).toHaveText("L");
    await expect(totalRow.locator("td").nth(2)).toHaveText("22.75");
    await expect(totalRow.locator("td").nth(3)).toHaveText("21");
    await expect(page.locator("[data-grand-total]")).toHaveText(
      "Grand total: 22.75",
    );
    await Promise.all([
      page.waitForRequest((req) => {
        if (!isWasteRequest(req)) {
          return false;
        }
        const params = new URL(req.url()).searchParams;
        return (
          params.get("page") === "2" &&
          params.get("store") === String(store.id) &&
          params.get("product") === String(product.id) &&
          params.get("start") === "2026-03-15T00:00:00.000Z"
        );
      }),
      page.getByRole("button", { name: "Next" }).click(),
    ]);
    await expect(page.locator(".pager-label")).toHaveText("Page 2 of 2");
    await expect(eventRows).toHaveCount(1);
    await expect(eventRows.first().locator("td").nth(7)).toHaveText("waste 1");
    await expect(page.locator("[data-grand-total]")).toHaveText(
      "Grand total: 22.75",
    );
  } finally {
    await admin.dispose();
  }
});

test("the waste report shows an empty range and keeps the chosen dates on field errors", async ({
  page,
}) => {
  test.skip(!existsSync(WASTE_SCREEN), "waste screen lands in T037");
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.locator("table thead th")).toHaveText([
    "Employee",
    "Store",
    "Start (UTC)",
    "End (UTC)",
    "Actions",
  ]);
  await page.evaluate(() => {
    window.location.hash = "#/waste";
  });
  await expect(page.locator("[data-events-table] table thead th")).toHaveText(
    WASTE_EVENT_HEADINGS,
  );
  const today = todayUtcDate();
  await page.getByLabel("Start date (UTC)").fill("");
  const missingPromise = page.waitForRequest((req) => {
    if (!isWasteRequest(req)) {
      return false;
    }
    return new URL(req.url()).searchParams.get("start") === null;
  });
  await page.getByRole("button", { name: "Run report" }).click();
  await missingPromise;
  await expect(page.locator('[data-field-error="start"]')).toContainText(
    "This field is required.",
  );
  await expect(page.getByLabel("Start date (UTC)")).toHaveValue("");
  await expect(page.getByLabel("End date (UTC)")).toHaveValue(today);
  await expect(page.locator("[data-events-table] table tbody tr")).toHaveCount(
    0,
  );
  await page.getByLabel("Start date (UTC)").fill("2026-03-16");
  await page.getByLabel("End date (UTC)").fill("2026-03-15");
  const invertedPromise = page.waitForRequest((req) => {
    if (!isWasteRequest(req)) {
      return false;
    }
    const params = new URL(req.url()).searchParams;
    return (
      params.get("start") === "2026-03-16T00:00:00.000Z" &&
      params.get("end") === "2026-03-15T23:59:59.999Z"
    );
  });
  await page.getByRole("button", { name: "Run report" }).click();
  await invertedPromise;
  await expect(page.locator('[data-field-error="end"]')).toContainText(
    "The end must not be earlier than the start.",
  );
  await expect(page.getByLabel("Start date (UTC)")).toHaveValue("2026-03-16");
  await expect(page.getByLabel("End date (UTC)")).toHaveValue("2026-03-15");
  await page.getByLabel("Start date (UTC)").fill("2000-01-01");
  await page.getByLabel("End date (UTC)").fill("2000-01-01");
  await Promise.all([
    page.waitForRequest((req) => {
      if (!isWasteRequest(req)) {
        return false;
      }
      const params = new URL(req.url()).searchParams;
      return (
        params.get("start") === "2000-01-01T00:00:00.000Z" &&
        params.get("end") === "2000-01-01T23:59:59.999Z"
      );
    }),
    page.getByRole("button", { name: "Run report" }).click(),
  ]);
  await expect(page.locator("[data-empty]")).toBeVisible();
  await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
  await expect(page.locator("[data-events-table] table tbody tr")).toHaveCount(
    0,
  );
  await expect(page.locator("[data-totals-table] table thead th")).toHaveText(
    WASTE_TOTAL_HEADINGS,
  );
  await expect(page.locator("[data-totals-table] table tbody tr")).toHaveCount(
    0,
  );
  await expect(page.locator("[data-grand-total]")).toHaveText("Grand total: 0");
  await expect(page.locator("[data-error]")).toBeHidden();
});

test("an out-of-scope store filter in the waste report shows the forbidden detail and no rows", async ({
  page,
}) => {
  test.skip(!existsSync(WASTE_SCREEN), "waste screen lands in T037");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 Waste Guard Store ${uniqueSuffix()}`,
    });
    const product = await seedProduct(admin.api, admin.token, {
      name: `0 Waste Guard Item ${uniqueSuffix()}`,
    });
    await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      type: "RECEIVED",
      quantity: "10",
    });
    await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      type: "WASTE",
      quantity: "1",
      note: "guard waste",
    });
    const manager = await seedStaffAccount(admin.api, admin.token, "MANAGER", [
      String(store.id),
    ]);
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/waste";
    });
    await expect(
      page.getByLabel("Store").locator("option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await apiCall(
      admin.api,
      admin.token,
      "PATCH",
      `/api/accounts/${manager.account.id}/`,
      { store_ids: [] },
    );
    await page.getByLabel("Store").selectOption({ label: String(store.name) });
    const forbiddenPromise = page.waitForRequest(
      (req) =>
        isWasteRequest(req) &&
        new URL(req.url()).searchParams.get("store") === String(store.id),
    );
    await page.getByRole("button", { name: "Run report" }).click();
    await forbiddenPromise;
    await expect(page.locator("[data-error]")).toContainText(
      "This record is outside your store access.",
    );
    await expect(page.locator("[data-events-table] table tbody tr")).toHaveCount(
      0,
    );
  } finally {
    await admin.dispose();
  }
});

test("the activity feed shows the contract columns newest first with mixed kinds, filters, paging, and an empty state", async ({
  page,
}) => {
  test.skip(!existsSync(ACTIVITY_SCREEN), "activity screen lands in T038");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 Activity Store ${uniqueSuffix()}`,
    });
    const emptyStore = await seedStore(admin.api, admin.token, {
      name: `0 Empty Act Store ${uniqueSuffix()}`,
    });
    const product = await seedProduct(admin.api, admin.token, {
      name: `0 Activity Item ${uniqueSuffix()}`,
      unit: "pcs",
    });
    for (let index = 0; index < 20; index += 1) {
      const minute = String(index).padStart(2, "0");
      await recordMovement(admin.api, admin.token, {
        product: product.id,
        pool: "BRANCH",
        store: store.id,
        type: "RECEIVED",
        quantity: "1",
        at: `2026-04-11T10:${minute}:00Z`,
      });
    }
    await recordCount(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      counted: "20",
      note: "activity count",
      at: "2026-04-11T10:20:00Z",
    });
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/activity";
    });
    await expect(page.locator("table thead th")).toHaveText(
      ACTIVITY_HEADINGS,
    );
    await expect(
      page.getByLabel("Store").locator("option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await expect(
      page
        .getByLabel("Product")
        .locator("option", { hasText: String(product.name) }),
    ).toHaveCount(1);
    await page.getByLabel("Store").selectOption({ label: String(store.name) });
    await page
      .getByLabel("Product")
      .selectOption({ label: String(product.name) });
    const filteredPromise = page.waitForRequest((req) => {
      if (!isActivityRequest(req)) {
        return false;
      }
      const params = new URL(req.url()).searchParams;
      return (
        params.get("store") === String(store.id) &&
        params.get("product") === String(product.id) &&
        params.get("page") === "1"
      );
    });
    await page.getByRole("button", { name: "Apply filters" }).click();
    await filteredPromise;
    await expect(page.locator(".pager-label")).toHaveText("Page 1 of 2");
    const rows = page.locator("table tbody tr");
    await expect(rows).toHaveCount(20);
    const firstRow = rows.nth(0);
    await expect(firstRow.locator("td").nth(0)).toHaveText(
      "2026-04-11T10:20:00.000Z",
    );
    await expect(firstRow.locator("td").nth(1)).toHaveText(
      String(product.name),
    );
    await expect(firstRow.locator("td").nth(2)).toHaveText("COUNT");
    await expect(firstRow.locator("td").nth(3)).toHaveText("");
    await expect(firstRow.locator("td").nth(4)).toHaveText("");
    await expect(firstRow.locator("td").nth(5)).toHaveText("20");
    await expect(firstRow.locator("td").nth(9)).toHaveText("activity count");
    const secondRow = rows.nth(1);
    await expect(secondRow.locator("td").nth(2)).toHaveText("MOVEMENT");
    await expect(secondRow.locator("td").nth(3)).toHaveText("RECEIVED");
    await expect(secondRow.locator("td").nth(4)).toHaveText("1");
    await Promise.all([
      page.waitForRequest((req) => {
        if (!isActivityRequest(req)) {
          return false;
        }
        const params = new URL(req.url()).searchParams;
        return (
          params.get("page") === "2" &&
          params.get("store") === String(store.id) &&
          params.get("product") === String(product.id)
        );
      }),
      page.getByRole("button", { name: "Next" }).click(),
    ]);
    await expect(page.locator(".pager-label")).toHaveText("Page 2 of 2");
    await expect(rows).toHaveCount(1);
    await expect(rows.first().locator("td").nth(0)).toHaveText(
      "2026-04-11T10:00:00.000Z",
    );
    await page
      .getByLabel("Store")
      .selectOption({ label: String(emptyStore.name) });
    await page.getByLabel("Product").selectOption("");
    await Promise.all([
      page.waitForRequest((req) => {
        if (!isActivityRequest(req)) {
          return false;
        }
        const params = new URL(req.url()).searchParams;
        return (
          params.get("store") === String(emptyStore.id) &&
          params.get("page") === "1"
        );
      }),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(page.locator("[data-empty]")).toBeVisible();
    await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
    await expect(rows).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("the activity feed renders an API decimal string exactly and a nonzero offset instant under a UTC label", async ({
  page,
}) => {
  test.skip(!existsSync(ACTIVITY_SCREEN), "activity screen lands in T038");
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.locator("table thead th")).toHaveText([
    "Employee",
    "Store",
    "Start (UTC)",
    "End (UTC)",
    "Actions",
  ]);
  await page.route(/\/api\/stock\/activity\//, async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": WEB_ORIGIN },
      body: JSON.stringify({
        count: 1,
        next: null,
        previous: null,
        results: [
          {
            id: "65f1c0a2b3d4e5f6a7b8c9d5",
            stock_id: "65f1c0a2b3d4e5f6a7b8c9d4",
            product_id: "65f1c0a2b3d4e5f6a7b8c9d2",
            product_name: "Decimal Item",
            unit: "kg",
            pool: "BRANCH",
            store_id: "65f1c0a2b3d4e5f6a7b8c9d1",
            store_name: "Offset Store",
            kind: "MOVEMENT",
            type: "WASTE",
            quantity: "2.75",
            counted: null,
            by_id: "65f1c0a2b3d4e5f6a7b8c9d0",
            by_name: "Ana Silva",
            at: "2026-11-26T14:31:00+02:00",
            note: "exact decimal",
          },
        ],
      }),
    });
  });
  await page.evaluate(() => {
    window.location.hash = "#/activity";
  });
  await expect(page.locator("table thead th")).toHaveText(
    ACTIVITY_HEADINGS,
  );
  const row = page.locator("table tbody tr").first();
  await expect(row.locator("td").nth(0)).toHaveText(
    "2026-11-26T12:31:00.000Z",
  );
  await expect(row.locator("td").nth(4)).toHaveText("2.75");
  await expect(row.locator("td").nth(5)).toHaveText("");
  await expect(row.locator("td").nth(9)).toHaveText("exact decimal");
});

test("a barista reads the waste report and activity feed with no write controls", async ({
  page,
}) => {
  test.skip(
    !existsSync(WASTE_SCREEN) || !existsSync(ACTIVITY_SCREEN),
    "waste and activity screens land in T037 and T038",
  );
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 Barista Store ${uniqueSuffix()}`,
    });
    const product = await seedProduct(admin.api, admin.token, {
      name: `0 Barista Feed Item ${uniqueSuffix()}`,
    });
    await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      type: "RECEIVED",
      quantity: "10",
      at: "2026-05-05T09:00:00Z",
    });
    await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: store.id,
      type: "WASTE",
      quantity: "1",
      note: "barista visible waste",
      at: "2026-05-05T10:00:00Z",
    });
    const barista = await seedStaffAccount(
      admin.api,
      admin.token,
      "BARISTA",
      [String(store.id)],
    );
    await signIn(page, barista.email, barista.password);
    await page.evaluate(() => {
      window.location.hash = "#/waste";
    });
    await expect(
      page.getByLabel("Store").locator("option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await page.getByLabel("Start date (UTC)").fill("2026-05-05");
    await page.getByLabel("End date (UTC)").fill("2026-05-05");
    await page.getByLabel("Store").selectOption({ label: String(store.name) });
    await page
      .getByLabel("Product")
      .selectOption({ label: String(product.name) });
    await Promise.all([
      page.waitForRequest(
        (req) =>
          isWasteRequest(req) &&
          new URL(req.url()).searchParams.get("start") ===
            "2026-05-05T00:00:00.000Z",
      ),
      page.getByRole("button", { name: "Run report" }).click(),
    ]);
    await expect(
      page.locator("[data-events-table] table tbody tr", {
        hasText: "barista visible waste",
      }),
    ).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: "Record movement" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Record count" }),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
    await page.evaluate(() => {
      window.location.hash = "#/activity";
    });
    await expect(page.locator("table thead th")).toHaveText(
      ACTIVITY_HEADINGS,
    );
    await expect(
      page.getByLabel("Store").locator("option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await page.getByLabel("Store").selectOption({ label: String(store.name) });
    await page
      .getByLabel("Product")
      .selectOption({ label: String(product.name) });
    await Promise.all([
      page.waitForRequest(
        (req) =>
          isActivityRequest(req) &&
          new URL(req.url()).searchParams.get("store") === String(store.id),
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(
      page.locator("table tbody tr", { hasText: "barista visible waste" }),
    ).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: "Record movement" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Record count" }),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("the waste and activity store and product selectors each load one bounded page with page_size=100", async ({
  page,
}) => {
  test.skip(
    !existsSync(WASTE_SCREEN) || !existsSync(ACTIVITY_SCREEN),
    "waste and activity screens land in T037 and T038",
  );
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.locator("table thead th")).toHaveText([
    "Employee",
    "Store",
    "Start (UTC)",
    "End (UTC)",
    "Actions",
  ]);
  const seen = [];
  page.on("request", (req) => {
    if (req.method() !== "GET") {
      return;
    }
    const path = new URL(req.url()).pathname;
    if (path === "/api/stores/" || path === "/api/products/") {
      seen.push(req.url());
    }
  });
  await page.evaluate(() => {
    window.location.hash = "#/waste";
  });
  await expect(page.locator("[data-events-table] table thead th")).toHaveText(
    WASTE_EVENT_HEADINGS,
  );
  const wasteStores = seen.filter(
    (url) => new URL(url).pathname === "/api/stores/",
  );
  const wasteProducts = seen.filter(
    (url) => new URL(url).pathname === "/api/products/",
  );
  expect(wasteStores.length).toBe(1);
  expect(wasteProducts.length).toBe(1);
  for (const url of [...wasteStores, ...wasteProducts]) {
    const params = new URL(url).searchParams;
    expect(params.get("page_size")).toBe("100");
    expect(params.get("page")).toBeNull();
  }
  seen.length = 0;
  await page.evaluate(() => {
    window.location.hash = "#/activity";
  });
  await expect(page.locator("table thead th")).toHaveText(
    ACTIVITY_HEADINGS,
  );
  const activityStores = seen.filter(
    (url) => new URL(url).pathname === "/api/stores/",
  );
  const activityProducts = seen.filter(
    (url) => new URL(url).pathname === "/api/products/",
  );
  expect(activityStores.length).toBe(1);
  expect(activityProducts.length).toBe(1);
  for (const url of [...activityStores, ...activityProducts]) {
    const params = new URL(url).searchParams;
    expect(params.get("page_size")).toBe("100");
    expect(params.get("page")).toBeNull();
  }
});
