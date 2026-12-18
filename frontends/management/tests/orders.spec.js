import { expect, request, test } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  API_ORIGIN,
  WEB_ORIGIN,
  createAdminSession,
  recordMovement,
  seedAccount,
  seedProduct,
  seedStore,
  signIn,
  uniqueSuffix,
} from "./helpers.js";

const ORDER_HEADINGS = ["Reference", "Status", "Placed (UTC)", "Total", "Items"];

/**
 * Seed one account with a chosen role and store list.
 *
 * @param {import("@playwright/test").APIRequestContext} api admin request context
 * @param {string} token admin bearer token
 * @param {string} role account role
 * @param {string[]} storeIds assigned store ids
 * @returns {Promise<{ email: string, password: string }>} seeded credentials
 */
async function seedStaff(api, token, role, storeIds = []) {
  const email = `${role.toLowerCase()}-orders-${uniqueSuffix()}@example.com`;
  const password = "orders-password-123";
  await seedAccount(api, token, {
    email,
    password,
    role,
    store_ids: storeIds,
    first_name: "Orders",
    last_name: "Tester",
  });
  return { email, password };
}

/**
 * Place one order through the public checkout route.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context on the API origin
 * @param {string} productId product id with online stock
 * @param {number} quantity whole quantity to order
 * @returns {Promise<Record<string, unknown>>} order confirmation
 */
async function placeOrder(api, productId, quantity = 1) {
  const response = await api.post("/api/public/orders/", {
    data: { items: [{ product_id: productId, quantity }] },
  });
  if (!response.ok()) {
    throw new Error(`Order placement failed with ${response.status()}`);
  }
  return response.json();
}

test("an admin reads orders newest first with paging and embedded lines", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const product = await seedProduct(admin.api, admin.token, {
      name: `0 Order Item ${uniqueSuffix()}`,
      unit: "bag",
      price: "12.50",
    });
    await recordMovement(admin.api, admin.token, {
      product: product.id,
      pool: "ONLINE",
      type: "RECEIVED",
      quantity: "50",
    });
    const publicApi = await request.newContext({ baseURL: API_ORIGIN });
    const references = [];
    try {
      for (let index = 0; index < 21; index += 1) {
        const order = await placeOrder(publicApi, String(product.id));
        references.push(String(order.reference));
      }
    } finally {
      await publicApi.dispose();
    }
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/orders";
    });
    await expect(page.locator("table thead th")).toHaveText(ORDER_HEADINGS);
    await expect(page.locator(".pager-label")).toHaveText(/^Page 1 of \d+$/);
    const pagerText = await page.locator(".pager-label").textContent();
    const totalPages = Number((pagerText ?? "").split(" of ")[1]);
    expect(totalPages).toBeGreaterThan(1);
    const rows = page.locator("table tbody tr");
    await expect(rows).toHaveCount(20);
    await expect(rows.nth(0).locator("td").nth(0)).toHaveText(references[20]);
    await expect(rows.nth(1).locator("td").nth(0)).toHaveText(references[19]);
    await expect(rows.nth(19).locator("td").nth(0)).toHaveText(references[1]);
    const firstRow = rows.nth(0);
    await expect(firstRow.locator("td").nth(1)).toHaveText("PLACED");
    await expect(firstRow.locator("td").nth(2)).toHaveText(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
    );
    await expect(firstRow.locator("td").nth(3)).toHaveText("12.50");
    const itemsText = await firstRow.locator("td").nth(4).innerText();
    expect(itemsText).toContain(String(product.name));
    expect(itemsText).toContain("1");
    expect(itemsText).toContain("bag");
    expect(itemsText).toContain("12.50");
    await Promise.all([
      page.waitForRequest((req) => {
        if (req.method() !== "GET") {
          return false;
        }
        const url = new URL(req.url());
        return (
          url.pathname === "/api/orders/" && url.searchParams.get("page") === "2"
        );
      }),
      page.getByRole("button", { name: "Next" }).click(),
    ]);
    await expect(page.locator(".pager-label")).toHaveText(
      `Page 2 of ${totalPages}`,
    );
    await expect(rows.nth(0).locator("td").nth(0)).toHaveText(references[0]);
    await expect(page.getByRole("button", { name: "Previous" })).toBeEnabled();
  } finally {
    await admin.dispose();
  }
});

test("an order renders the exact decimal price and a nonzero offset instant under UTC", async ({
  page,
}) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.route(/\/api\/orders\//, async (route) => {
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
            reference: "REF123456789",
            status: "PLACED",
            placed_at: "2026-11-26T14:31:00+02:00",
            total: "25.00",
            items: [
              {
                product_id: "65f1c0a2b3d4e5f6a7b8c9d2",
                name: "Decimal Item",
                unit: "bag",
                quantity: 2,
                unit_price: "12.50",
              },
            ],
          },
        ],
      }),
    });
  });
  await page.evaluate(() => {
    window.location.hash = "#/orders";
  });
  await expect(page.locator("table thead th")).toHaveText(ORDER_HEADINGS);
  const row = page.locator("table tbody tr").first();
  await expect(row.locator("td").nth(0)).toHaveText("REF123456789");
  await expect(row.locator("td").nth(1)).toHaveText("PLACED");
  await expect(row.locator("td").nth(2)).toHaveText(
    "2026-11-26T12:31:00.000Z",
  );
  await expect(row.locator("td").nth(3)).toHaveText("25.00");
  const itemsText = await row.locator("td").nth(4).innerText();
  expect(itemsText).toContain("Decimal Item");
  expect(itemsText).toContain("2");
  expect(itemsText).toContain("bag");
  expect(itemsText).toContain("12.50");
});

test("the order list offers no filters and no write controls", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.evaluate(() => {
    window.location.hash = "#/orders";
  });
  await expect(page.locator("table thead th")).toHaveText(ORDER_HEADINGS);
  await expect(page.locator("main select")).toHaveCount(0);
  await expect(page.locator("main input")).toHaveCount(0);
  await expect(page.locator("main form")).toHaveCount(0);
  for (const label of [
    "New order",
    "Create order",
    "Edit",
    "Delete",
    "Save order",
    "Record movement",
    "Record count",
  ]) {
    await expect(
      page.getByRole("button", { name: label, exact: true }),
    ).toHaveCount(0);
  }
});

test("an empty order list shows the empty state", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.route(/\/api\/orders\//, async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": WEB_ORIGIN },
      body: JSON.stringify({ count: 0, next: null, previous: null, results: [] }),
    });
  });
  await page.evaluate(() => {
    window.location.hash = "#/orders";
  });
  await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
  await expect(page.locator("table tbody tr")).toHaveCount(0);
  await expect(page.locator("[data-error]")).toBeHidden();
});

test("a manager or barista opening #/orders sees the forbidden detail and no rows", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token);
    const manager = await seedStaff(admin.api, admin.token, "MANAGER", [
      String(store.id),
    ]);
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/orders";
    });
    await expect(page.locator("[data-error]")).toContainText(
      "This record is outside your store access.",
    );
    await expect(page.locator("table tbody tr")).toHaveCount(0);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/#\/sign-in/);

    const barista = await seedStaff(admin.api, admin.token, "BARISTA", [
      String(store.id),
    ]);
    await signIn(page, barista.email, barista.password);
    await page.evaluate(() => {
      window.location.hash = "#/orders";
    });
    await expect(page.locator("[data-error]")).toContainText(
      "This record is outside your store access.",
    );
    await expect(page.locator("table tbody tr")).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});
