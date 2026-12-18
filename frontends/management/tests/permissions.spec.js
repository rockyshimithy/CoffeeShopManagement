import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, request, test } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  API_ORIGIN,
  apiCall,
  apiSignIn,
  createAdminSession,
  recordMovement,
  seedAccount,
  seedProduct,
  seedStore,
  signIn,
  uniqueSuffix,
} from "./helpers.js";

const SHIFTS_SCREEN = fileURLToPath(
  new URL("../src/screens/shifts.js", import.meta.url),
);
const ACCOUNTS_SCREEN = fileURLToPath(
  new URL("../src/screens/accounts.js", import.meta.url),
);
const STOCK_HISTORY_SCREEN = fileURLToPath(
  new URL("../src/screens/stock-history.js", import.meta.url),
);
const WRITE_LABELS = [
  "New shift",
  "Edit",
  "Delete",
  "Record movement",
  "Record count",
  "New account",
  "New store",
  "Add employee",
  "Deactivate",
  "Reactivate",
];

/**
 * Seed one active account with a unique email and sign it in through the page.
 *
 * @param {import("@playwright/test").APIRequestContext} api admin request context
 * @param {string} token admin bearer token
 * @param {string} role account role
 * @param {string[]} storeIds assigned store ids
 * @returns {Promise<{ account: Record<string, unknown>, email: string, password: string }>} seeded account details
 */
async function seedAndSignIn(api, token, role, storeIds) {
  const email = `${role.toLowerCase()}-${uniqueSuffix()}@example.com`;
  const password = "permissions-password-123";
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

test("barista navigation matches the role map and hides Accounts and Orders", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token);
    const seeded = await seedAndSignIn(admin.api, admin.token, "BARISTA", [
      String(store.id),
    ]);
    await signIn(page, seeded.email, seeded.password);
    expect(await page.locator("header nav a").allTextContents()).toEqual([
      "Profile",
      "Shifts",
      "Stock",
      "Waste report",
      "Activity",
      "Employees",
      "Stores",
    ]);
    await expect(page.getByRole("link", { name: "Accounts" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Orders" })).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("a store manager sees Accounts but never Orders", async ({ page }) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token);
    const seeded = await seedAndSignIn(admin.api, admin.token, "MANAGER", [
      String(store.id),
    ]);
    await signIn(page, seeded.email, seeded.password);
    const links = await page.locator("header nav a").allTextContents();
    expect(links).toEqual([
      "Profile",
      "Shifts",
      "Stock",
      "Waste report",
      "Activity",
      "Employees",
      "Accounts",
      "Stores",
    ]);
    await expect(page.getByRole("link", { name: "Orders" })).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("an admin sees all nine navigation links with the role map labels", async ({
  page,
}) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  expect(await page.locator("header nav a").allTextContents()).toEqual([
    "Profile",
    "Shifts",
    "Stock",
    "Waste report",
    "Activity",
    "Employees",
    "Accounts",
    "Stores",
    "Orders",
  ]);
});

test("a barista sees no create, edit, delete, movement, count, or record mutation control", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token);
    const seeded = await seedAndSignIn(admin.api, admin.token, "BARISTA", [
      String(store.id),
    ]);
    await signIn(page, seeded.email, seeded.password);
    const hrefs = await page
      .locator("header nav a")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
    for (const href of hrefs) {
      await page.evaluate((target) => {
        window.location.hash = target;
      }, href);
      await page.waitForTimeout(400);
      for (const label of WRITE_LABELS) {
        await expect(page.getByRole("button", { name: label, exact: true })).toHaveCount(0);
      }
    }
  } finally {
    await admin.dispose();
  }
});

test("a manager of store A sees only store A choices in forms", async ({ page }) => {
  test.skip(!existsSync(SHIFTS_SCREEN), "shifts screen lands in T028");
  const admin = await createAdminSession();
  try {
    const storeA = await seedStore(admin.api, admin.token, {
      name: `Store A ${uniqueSuffix()}`,
    });
    const storeB = await seedStore(admin.api, admin.token, {
      name: `Store B ${uniqueSuffix()}`,
    });
    const seeded = await seedAndSignIn(admin.api, admin.token, "MANAGER", [
      String(storeA.id),
    ]);
    await signIn(page, seeded.email, seeded.password);
    await page.evaluate(() => {
      window.location.hash = "#/shifts";
    });
    const storeSelect = page.getByLabel("Store").first();
    await expect(storeSelect).toBeVisible();
    await expect(
      storeSelect.locator("option", { hasText: String(storeA.name) }),
    ).toHaveCount(1);
    const options = await storeSelect.locator("option").allTextContents();
    expect(options).toContain(String(storeA.name));
    expect(options).not.toContain(String(storeB.name));
  } finally {
    await admin.dispose();
  }
});

test("a manager opening a store B stock history sees the API forbidden message and no rows", async ({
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
      quantity: "10",
    });
    const stockId = String(movement.stock.id);
    const seeded = await seedAndSignIn(admin.api, admin.token, "MANAGER", [
      String(storeA.id),
    ]);
    await signIn(page, seeded.email, seeded.password);
    await page.evaluate((id) => {
      window.location.hash = `#/stock/${id}/history`;
    }, stockId);
    await expect(page.locator("[data-error]")).toContainText(
      "This record is outside your store access.",
    );
    await expect(page.locator("table tbody tr")).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("role and store assignments changed by another admin make the next API answer decide", async ({
  page,
}) => {
  test.skip(!existsSync(STOCK_HISTORY_SCREEN), "stock history screen lands in T035");
  const admin = await createAdminSession();
  try {
    const storeA = await seedStore(admin.api, admin.token);
    const product = await seedProduct(admin.api, admin.token);
    const movement = await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "BRANCH",
      store: storeA.id,
      type: "RECEIVED",
      quantity: "5",
    });
    const stockId = String(movement.stock.id);
    const seeded = await seedAndSignIn(admin.api, admin.token, "MANAGER", [
      String(storeA.id),
    ]);
    await signIn(page, seeded.email, seeded.password);
    await page.evaluate((id) => {
      window.location.hash = `#/stock/${id}/history`;
    }, stockId);
    await expect(page.locator("[data-error]")).toBeHidden();
    await apiCall(
      admin.api,
      admin.token,
      "PATCH",
      `/api/accounts/${seeded.account.id}/`,
      { store_ids: [] },
    );
    await page.evaluate(() => {
      window.location.hash = "#/stock";
    });
    await page.waitForTimeout(200);
    await page.evaluate((id) => {
      window.location.hash = `#/stock/${id}/history`;
    }, stockId);
    await expect(page.locator("[data-error]")).toContainText(
      "This record is outside your store access.",
    );
    await expect(page.locator("table tbody tr")).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("a barista writing through a direct API call is refused by the API", async () => {
  const admin = await createAdminSession();
  const api = await request.newContext({ baseURL: API_ORIGIN });
  try {
    const store = await seedStore(admin.api, admin.token);
    const email = `barista-api-${uniqueSuffix()}@example.com`;
    const password = "barista-password-123";
    await seedAccount(admin.api, admin.token, {
      email,
      password,
      role: "BARISTA",
      store_ids: [store.id],
    });
    const session = await apiSignIn(api, email, password);
    const response = await api.post("/api/shifts/", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      data: {
        employee_id: "000000000000000000000001",
        store_id: String(store.id),
        starts_at: "2027-01-04T08:00:00Z",
        ends_at: "2027-01-04T16:00:00Z",
      },
    });
    expect(response.status()).toBe(403);
    const body = await response.json();
    expect(String(body.detail)).toContain("role");
  } finally {
    await api.dispose();
    await admin.dispose();
  }
});

test("account forms offer all five roles for an admin and only BARISTA and SUPERVISOR for a manager", async ({
  page,
}) => {
  test.skip(!existsSync(ACCOUNTS_SCREEN), "accounts screen lands in T030");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token);
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/accounts";
    });
    await page.getByRole("button", { name: "New account" }).click();
    const adminForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Create account" }) });
    await expect(adminForm).toBeVisible();
    const adminOptions = await adminForm
      .getByLabel("Role", { exact: true })
      .locator("option")
      .allTextContents();
    expect(new Set(adminOptions)).toEqual(
      new Set(["ADMIN", "REGIONAL_MANAGER", "MANAGER", "SUPERVISOR", "BARISTA"]),
    );

    const manager = await seedAndSignIn(admin.api, admin.token, "MANAGER", [
      String(store.id),
    ]);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/#\/sign-in/);
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/accounts";
    });
    await page.getByRole("button", { name: "New account" }).click();
    const managerForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Create account" }) });
    await expect(managerForm).toBeVisible();
    const managerOptions = await managerForm
      .getByLabel("Role", { exact: true })
      .locator("option")
      .allTextContents();
    expect(new Set(managerOptions)).toEqual(new Set(["BARISTA", "SUPERVISOR"]));
  } finally {
    await admin.dispose();
  }
});

test("a direct visit to a disallowed route mounts the screen and shows the API 403 detail with no data", async ({
  page,
}) => {
  test.skip(!existsSync(ACCOUNTS_SCREEN), "accounts screen lands in T030");
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token);
    const seeded = await seedAndSignIn(admin.api, admin.token, "BARISTA", [
      String(store.id),
    ]);
    await signIn(page, seeded.email, seeded.password);
    await page.evaluate(() => {
      window.location.hash = "#/accounts";
    });
    await expect(page.locator("[data-error]")).toContainText(
      "Your role may not perform this action.",
    );
    await expect(page.locator("table tbody tr")).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});
