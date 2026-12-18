import { expect, request, test } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  API_ORIGIN,
  adminLogin,
  apiCall,
  apiSignIn,
  createAdminSession,
  seedAccount,
  seedEmployee,
  seedShift,
  seedStore,
  signIn,
  uniqueSuffix,
} from "./helpers.js";

const DAY_MS = 24 * 60 * 60 * 1000;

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
 * Format a date as a UTC day string.
 *
 * @param {Date} date date to format
 * @returns {string} day in YYYY-MM-DD form
 */
function dayText(date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Add days to one date.
 *
 * @param {Date} date starting date
 * @param {number} days number of days to add
 * @returns {Date} shifted date
 */
function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

/**
 * Parse the query of one shifts request URL.
 *
 * @param {string} url request URL
 * @returns {{ from: string, to: string, store: string, page: string }} query values
 */
function shiftQuery(url) {
  const params = new URL(url).searchParams;
  return {
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    store: params.get("store") ?? "",
    page: params.get("page") ?? "",
  };
}

/**
 * Seed one account with an employee profile in the given stores.
 *
 * @param {{ api: import("@playwright/test").APIRequestContext, token: string }} admin admin session
 * @param {string} role account role
 * @param {string[]} storeIds assigned store ids
 * @param {string} firstName first name used in the employee name
 * @returns {Promise<{ account: Record<string, unknown>, employee: Record<string, unknown>, email: string, password: string, firstName: string }>} seeded staff
 */
async function seedStaff(admin, role, storeIds, firstName) {
  const email = `${role.toLowerCase()}-${uniqueSuffix()}@example.com`;
  const password = "screens-password-123";
  const account = await seedAccount(admin.api, admin.token, {
    email,
    password,
    role,
    store_ids: storeIds,
    first_name: firstName,
    last_name: "Worker",
  });
  const employee = await seedEmployee(admin.api, admin.token, {
    user_id: account.id,
    hire_date: "2026-01-15",
  });
  return { account, employee, email, password, firstName };
}

test("a manager creates, edits, and deletes a shift with confirmation", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 !Shift Store ${uniqueSuffix()}`,
    });
    const manager = await seedStaff(admin, "MANAGER", [String(store.id)], "Shane");
    await seedStaff(admin, "BARISTA", [String(store.id)], "Wendy");
    const monday = mondayOfWeek();
    const day = dayText(monday);
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/shifts";
    });
    await page.getByRole("button", { name: "New shift" }).click();
    const form = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Create shift" }) });
    await form.getByLabel("Store").selectOption({ label: String(store.name) });
    await expect(
      form.getByLabel("Employee").locator("option", { hasText: "Wendy Worker" }),
    ).toHaveCount(1);
    await form.getByLabel("Employee").selectOption({ label: "Wendy Worker" });
    await form.getByLabel("Start (UTC)").fill(`${day}T09:00`);
    await form.getByLabel("End (UTC)").fill(`${day}T17:00`);
    await form.getByRole("button", { name: "Create shift" }).click();
    const row = page.locator("table tbody tr", { hasText: "Wendy Worker" });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(`${day}T09:00:00.000Z`);
    await expect(row).toContainText(`${day}T17:00:00.000Z`);

    await row.getByRole("button", { name: "Edit" }).click();
    const editForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Save shift" }) });
    await expect(editForm).toContainText("Wendy Worker");
    await editForm.getByLabel("End (UTC)").fill(`${day}T18:00`);
    await editForm.getByRole("button", { name: "Save shift" }).click();
    await expect(
      page.locator("table tbody tr", { hasText: "Wendy Worker" }),
    ).toContainText(`${day}T18:00:00.000Z`);

    const deleteRequests = [];
    page.on("request", (req) => {
      if (req.method() === "DELETE") {
        deleteRequests.push(req.url());
      }
    });
    let confirmText = "";
    page.once("dialog", async (dialog) => {
      confirmText = dialog.message();
      await dialog.dismiss();
    });
    await page
      .locator("table tbody tr", { hasText: "Wendy Worker" })
      .getByRole("button", { name: "Delete" })
      .click();
    await page.waitForTimeout(300);
    expect(deleteRequests.length).toBe(0);
    expect(confirmText).toBe(
      `Delete shift for Wendy Worker at ${day}T09:00:00.000Z?`,
    );
    await expect(
      page.locator("table tbody tr", { hasText: "Wendy Worker" }),
    ).toHaveCount(1);

    page.once("dialog", async (dialog) => {
      await dialog.accept();
    });
    await page
      .locator("table tbody tr", { hasText: "Wendy Worker" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(
      page.locator("table tbody tr", { hasText: "Wendy Worker" }),
    ).toHaveCount(0);
    await page.reload();
    await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
  } finally {
    await admin.dispose();
  }
});

test("a barista reads the schedule with no create, edit, or delete control", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token);
    const barista = await seedStaff(admin, "BARISTA", [String(store.id)], "Bella");
    const monday = mondayOfWeek();
    const day = dayText(monday);
    await seedShift(admin.api, admin.token, {
      employee_id: barista.employee.id,
      store_id: store.id,
      starts_at: `${day}T10:00:00Z`,
      ends_at: `${day}T14:00:00Z`,
    });
    await signIn(page, barista.email, barista.password);
    await page.evaluate(() => {
      window.location.hash = "#/shifts";
    });
    await expect(
      page.locator("table tbody tr", { hasText: "Bella Worker" }),
    ).toHaveCount(1);
    await expect(page.getByRole("button", { name: "New shift" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("week controls send explicit Monday to Monday UTC bounds", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (req) => {
    if (req.method() === "GET" && req.url().includes("/api/shifts/")) {
      requests.push(req.url());
    }
  });
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  const monday = mondayOfWeek();
  const initial = shiftQuery(requests[requests.length - 1]);
  expect(initial.from).toBe(monday.toISOString());
  expect(initial.to).toBe(addDays(monday, 7).toISOString());
  await expect(page.locator("[data-week-range]")).toContainText(
    monday.toISOString(),
  );

  const nextFrom = addDays(monday, 7).toISOString();
  await Promise.all([
    page.waitForRequest(
      (req) =>
        req.url().includes("/api/shifts/") &&
        new URL(req.url()).searchParams.get("from") === nextFrom,
    ),
    page.getByRole("button", { name: "Next week" }).click(),
  ]);
  await expect(page.locator("[data-week-range]")).toContainText(nextFrom);
  const nextWeek = shiftQuery(requests[requests.length - 1]);
  expect(nextWeek.to).toBe(addDays(monday, 14).toISOString());

  await Promise.all([
    page.waitForRequest(
      (req) =>
        req.url().includes("/api/shifts/") &&
        new URL(req.url()).searchParams.get("from") === monday.toISOString(),
    ),
    page.getByRole("button", { name: "Previous week" }).click(),
  ]);
  await expect(page.locator("[data-week-range]")).toContainText(
    monday.toISOString(),
  );
  const back = shiftQuery(requests[requests.length - 1]);
  expect(back.to).toBe(addDays(monday, 7).toISOString());

  await Promise.all([
    page.waitForRequest(
      (req) =>
        req.url().includes("/api/shifts/") &&
        new URL(req.url()).searchParams.get("from") === nextFrom,
    ),
    page.getByRole("button", { name: "Next week" }).click(),
  ]);
  await Promise.all([
    page.waitForRequest(
      (req) =>
        req.url().includes("/api/shifts/") &&
        new URL(req.url()).searchParams.get("from") === monday.toISOString(),
    ),
    page.getByRole("button", { name: "This week" }).click(),
  ]);
  const thisWeek = shiftQuery(requests[requests.length - 1]);
  expect(thisWeek.from).toBe(monday.toISOString());
  expect(thisWeek.to).toBe(addDays(monday, 7).toISOString());
});

test("pagination keeps the store filter across pages", async ({ page }) => {
  const admin = await createAdminSession();
  try {
    const storeA = await seedStore(admin.api, admin.token, {
      name: `0 !Paged Store A ${uniqueSuffix()}`,
    });
    const storeB = await seedStore(admin.api, admin.token, {
      name: `0 !Paged Store B ${uniqueSuffix()}`,
    });
    const manager = await seedStaff(admin, "MANAGER", [String(storeA.id)], "Pam");
    const worker = await seedStaff(admin, "BARISTA", [String(storeA.id)], "Paul");
    const other = await seedStaff(admin, "BARISTA", [String(storeB.id)], "Olga");
    const monday = mondayOfWeek();
    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      for (const [startHour, endHour] of [
        [0, 2],
        [3, 5],
        [6, 8],
      ]) {
        const base = monday.getTime() + dayIndex * DAY_MS;
        await seedShift(admin.api, admin.token, {
          employee_id: worker.employee.id,
          store_id: storeA.id,
          starts_at: new Date(base + startHour * 3600000).toISOString(),
          ends_at: new Date(base + endHour * 3600000).toISOString(),
        });
      }
    }
    await seedShift(admin.api, admin.token, {
      employee_id: other.employee.id,
      store_id: storeB.id,
      starts_at: new Date(monday.getTime() + 9 * 3600000).toISOString(),
      ends_at: new Date(monday.getTime() + 10 * 3600000).toISOString(),
    });
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/shifts";
    });
    await expect(page.locator(".pager-label")).toHaveText("Page 1 of 2");
    await expect(page.locator("table tbody tr")).toHaveCount(20);
    await expect(
      page.locator("table tbody tr", { hasText: "Olga Worker" }),
    ).toHaveCount(0);

    const filterSelect = page.getByLabel("Store").first();
    await filterSelect.selectOption({ label: String(storeA.name) });
    await Promise.all([
      page.waitForRequest(
        (req) =>
          req.url().includes("/api/shifts/") &&
          new URL(req.url()).searchParams.get("store") === String(storeA.id) &&
          new URL(req.url()).searchParams.get("page") === "1",
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(page.locator(".pager-label")).toHaveText("Page 1 of 2");
    await Promise.all([
      page.waitForRequest(
        (req) =>
          req.url().includes("/api/shifts/") &&
          new URL(req.url()).searchParams.get("store") === String(storeA.id) &&
          new URL(req.url()).searchParams.get("page") === "2",
      ),
      page.getByRole("button", { name: "Next", exact: true }).click(),
    ]);
    await expect(page.locator(".pager-label")).toHaveText("Page 2 of 2");
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    await expect(page.getByLabel("Store").first()).toHaveValue(
      String(storeA.id),
    );
    await page.getByRole("button", { name: "Previous", exact: true }).click();
    await expect(page.locator(".pager-label")).toHaveText("Page 1 of 2");
  } finally {
    await admin.dispose();
  }
});

test("a store B shift is not shown or editable by the store A manager", async ({
  page,
}) => {
  const admin = await createAdminSession();
  const api = await request.newContext({ baseURL: API_ORIGIN });
  try {
    const storeA = await seedStore(admin.api, admin.token);
    const storeB = await seedStore(admin.api, admin.token);
    const manager = await seedStaff(admin, "MANAGER", [String(storeA.id)], "Mona");
    const other = await seedStaff(admin, "BARISTA", [String(storeB.id)], "Oscar");
    const monday = mondayOfWeek();
    const day = dayText(monday);
    const shift = await seedShift(admin.api, admin.token, {
      employee_id: other.employee.id,
      store_id: storeB.id,
      starts_at: `${day}T10:00:00Z`,
      ends_at: `${day}T12:00:00Z`,
    });
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/shifts";
    });
    await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
    await expect(
      page.locator("table tbody tr", { hasText: "Oscar Worker" }),
    ).toHaveCount(0);
    const session = await apiSignIn(api, manager.email, manager.password);
    const response = await api.patch(`/api/shifts/${shift.id}/`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
      data: { ends_at: `${day}T13:00:00Z` },
    });
    expect(response.status()).toBe(403);
  } finally {
    await api.dispose();
    await admin.dispose();
  }
});

test("shifts loading status and empty state follow the contract", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token);
    const manager = await seedStaff(admin, "MANAGER", [String(store.id)], "Milo");
    await page.route("**/api/shifts/?*", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await route.continue();
    });
    await signIn(page, manager.email, manager.password);
    await expect(page.locator("[data-loading]")).toBeVisible();
    await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
    await expect(page.locator("[data-empty]")).toBeVisible();
    await expect(page.locator("[data-loading]")).toBeHidden();
  } finally {
    await admin.dispose();
  }
});

test("shift field errors keep entered values and store nothing", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const storeA = await seedStore(admin.api, admin.token, {
      name: `0 !Error Store ${uniqueSuffix()}`,
    });
    const manager = await seedStaff(admin, "MANAGER", [String(storeA.id)], "Erin");
    const worker = await seedStaff(admin, "BARISTA", [String(storeA.id)], "Evan");
    const monday = mondayOfWeek();
    const day = dayText(monday);
    const nextDay = dayText(addDays(monday, 1));
    await seedShift(admin.api, admin.token, {
      employee_id: worker.employee.id,
      store_id: storeA.id,
      starts_at: `${day}T09:00:00Z`,
      ends_at: `${day}T12:00:00Z`,
    });
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/shifts";
    });
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    await page.getByRole("button", { name: "New shift" }).click();
    const form = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Create shift" }) });
    await form.getByLabel("Store").selectOption({ label: String(storeA.name) });
    await expect(
      form.getByLabel("Employee").locator("option", { hasText: "Evan Worker" }),
    ).toHaveCount(1);
    await form.getByLabel("Employee").selectOption({ label: "Evan Worker" });
    const startInput = form.getByLabel("Start (UTC)");
    const endInput = form.getByLabel("End (UTC)");

    await startInput.fill(`${day}T10:00`);
    await endInput.fill(`${day}T11:00`);
    await form.getByRole("button", { name: "Create shift" }).click();
    await expect(
      form.locator('[data-field-error="starts_at"]'),
    ).toHaveText("This shift overlaps another shift for the same employee.");
    await expect(startInput).toHaveValue(`${day}T10:00`);
    await expect(endInput).toHaveValue(`${day}T11:00`);

    await startInput.fill(`${day}T22:00`);
    await endInput.fill(`${nextDay}T02:00`);
    await form.getByRole("button", { name: "Create shift" }).click();
    await expect(form.locator('[data-field-error="ends_at"]')).toHaveText(
      "A shift cannot cross midnight.",
    );
    await expect(startInput).toHaveValue(`${day}T22:00`);
    await expect(endInput).toHaveValue(`${nextDay}T02:00`);

    await startInput.fill(`${day}T06:00`);
    await endInput.fill(`${day}T20:00`);
    await form.getByRole("button", { name: "Create shift" }).click();
    await expect(form.locator('[data-field-error="ends_at"]')).toHaveText(
      "A shift cannot last more than 12 hours.",
    );

    await apiCall(
      admin.api,
      admin.token,
      "PATCH",
      `/api/accounts/${worker.account.id}/`,
      { store_ids: [] },
    );
    await startInput.fill(`${day}T13:00`);
    await endInput.fill(`${day}T15:00`);
    await form.getByRole("button", { name: "Create shift" }).click();
    await expect(form.locator('[data-field-error="store_id"]')).toHaveText(
      "This employee is not assigned to this store.",
    );
    await expect(startInput).toHaveValue(`${day}T13:00`);
    await expect(endInput).toHaveValue(`${day}T15:00`);

    const stored = await apiCall(
      admin.api,
      admin.token,
      "GET",
      `/api/shifts/?from=${encodeURIComponent(monday.toISOString())}&to=${encodeURIComponent(addDays(monday, 7).toISOString())}&store=${String(storeA.id)}`,
    );
    expect(Number(stored.count)).toBe(1);
  } finally {
    await admin.dispose();
  }
});

test("accounts list shows columns, pages, and applies role, active, and store filters", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 !Accounts Store ${uniqueSuffix()}`,
    });
    const emails = [];
    for (let index = 0; index < 21; index += 1) {
      if (index > 0 && index % 4 === 0) {
        admin.token = String((await adminLogin(admin.api)).access_token);
      }
      const email = `listed-${index}-${uniqueSuffix()}@example.com`;
      emails.push(email);
      await seedAccount(admin.api, admin.token, {
        email,
        password: "listed-password-123",
        role: "BARISTA",
        store_ids: [store.id],
        first_name: "Listed",
        last_name: `User ${index}`,
      });
    }
    const listed = await apiCall(
      admin.api,
      admin.token,
      "GET",
      `/api/accounts/?role=BARISTA&store=${String(store.id)}`,
    );
    await apiCall(
      admin.api,
      admin.token,
      "PATCH",
      `/api/accounts/${String(listed.results[0].id)}/`,
      { is_active: false },
    );
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/accounts";
    });
    const storeSelect = page.getByLabel("Store", { exact: true }).first();
    await expect(
      storeSelect.locator("option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await storeSelect.selectOption({ label: String(store.name) });
    const roleSelect = page.getByLabel("Role", { exact: true }).first();
    const activeSelect = page.getByLabel("Active", { exact: true }).first();
    await roleSelect.selectOption({ label: "BARISTA" });
    await Promise.all([
      page.waitForRequest(
        (req) => {
          const params = new URL(req.url()).searchParams;
          return (
            req.url().includes("/api/accounts/") &&
            params.get("store") === String(store.id) &&
            params.get("role") === "BARISTA"
          );
        },
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(page.locator("table thead th")).toHaveText([
      "Email",
      "Name",
      "Role",
      "Active",
      "Stores",
      "Actions",
    ]);
    await expect(page.locator(".pager-label")).toHaveText("Page 1 of 2");
    await expect(page.locator("table tbody tr")).toHaveCount(20);
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toContainText("BARISTA");
    await expect(firstRow).toContainText(String(store.name));
    await Promise.all([
      page.waitForRequest(
        (req) =>
          req.url().includes("/api/accounts/") &&
          new URL(req.url()).searchParams.get("page") === "2",
      ),
      page.getByRole("button", { name: "Next", exact: true }).click(),
    ]);
    await expect(page.locator(".pager-label")).toHaveText("Page 2 of 2");
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    await page.getByRole("button", { name: "Previous", exact: true }).click();
    await expect(page.locator(".pager-label")).toHaveText("Page 1 of 2");

    await storeSelect.selectOption({ label: "All stores" });
    await roleSelect.selectOption({ label: "ADMIN" });
    await activeSelect.selectOption({ label: "Active" });
    await Promise.all([
      page.waitForRequest(
        (req) =>
          req.url().includes("/api/accounts/") &&
          new URL(req.url()).searchParams.get("role") === "ADMIN",
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(
      page.locator("table tbody tr", { hasText: ADMIN_EMAIL }),
    ).toHaveCount(1);
    for (const row of await page.locator("table tbody tr").all()) {
      await expect(row.locator("td").nth(2)).toHaveText("ADMIN");
      await expect(row.locator("td").nth(3)).toHaveText("Active");
    }

    await roleSelect.selectOption({ label: "BARISTA" });
    await activeSelect.selectOption({ label: "Inactive" });
    await storeSelect.selectOption({ label: String(store.name) });
    await Promise.all([
      page.waitForRequest(
        (req) => {
          const params = new URL(req.url()).searchParams;
          return (
            req.url().includes("/api/accounts/") &&
            params.get("is_active") === "false" &&
            params.get("store") === String(store.id)
          );
        },
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    await expect(page.locator("table tbody tr")).toContainText("Inactive");
    void emails;
  } finally {
    await admin.dispose();
  }
});

test("an admin creates, edits, deactivates, reactivates, changes a password, and deletes an account", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 !Crud Store ${uniqueSuffix()}`,
    });
    const email = `crud-${uniqueSuffix()}@example.com`;
    const firstPassword = "Strong-pass-9876!";
    const secondPassword = "Changed-pass-9876!";
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/accounts";
    });
    const storeSelect = page.getByLabel("Store", { exact: true }).first();
    await expect(
      storeSelect.locator("option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await storeSelect.selectOption({ label: String(store.name) });
    await Promise.all([
      page.waitForRequest(
        (req) =>
          req.url().includes("/api/accounts/") &&
          new URL(req.url()).searchParams.get("store") === String(store.id),
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await page.getByRole("button", { name: "New account" }).click();
    const createForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Create account" }) });
    await createForm.getByLabel("Email", { exact: true }).fill(email);
    await createForm.getByLabel("Password", { exact: true }).fill(firstPassword);
    await createForm.getByLabel("Role", { exact: true }).selectOption({ label: "BARISTA" });
    await createForm.getByLabel(String(store.name), { exact: true }).check();
    await createForm.getByLabel("First name").fill("Cara");
    await createForm.getByLabel("Last name").fill("Created");
    await createForm.getByRole("button", { name: "Create account" }).click();
    const row = page.locator("table tbody tr", { hasText: email });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Cara Created");
    await expect(row).toContainText("BARISTA");
    await expect(row).toContainText("Active");
    await expect(row).toContainText(String(store.name));

    await row.getByRole("button", { name: "Edit" }).click();
    const editForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Save account" }) });
    await editForm.getByLabel("First name").fill("Cara2");
    await editForm.getByRole("button", { name: "Save account" }).click();
    await expect(
      page.locator("table tbody tr", { hasText: email }),
    ).toContainText("Cara2 Created");

    let confirmText = "";
    page.once("dialog", async (dialog) => {
      confirmText = dialog.message();
      await dialog.accept();
    });
    await page
      .locator("table tbody tr", { hasText: email })
      .getByRole("button", { name: "Deactivate" })
      .click();
    await expect(page.locator("table tbody tr", { hasText: email })).toContainText(
      "Inactive",
    );
    expect(confirmText).toBe(`Deactivate account ${email}?`);
    await page
      .locator("table tbody tr", { hasText: email })
      .getByRole("button", { name: "Reactivate" })
      .click();
    await expect(page.locator("table tbody tr", { hasText: email })).toContainText(
      "Active",
    );

    await page
      .locator("table tbody tr", { hasText: email })
      .getByRole("button", { name: "Edit" })
      .click();
    const passwordForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Save account" }) });
    await passwordForm.getByLabel("New password").fill(secondPassword);
    await Promise.all([
      page.waitForResponse(
        (resp) =>
          resp.url().includes("/api/accounts/") &&
          resp.request().method() === "PATCH" &&
          resp.status() === 200,
      ),
      passwordForm.getByRole("button", { name: "Save account" }).click(),
    ]);
    await expect(passwordForm).toHaveCount(0);
    await expect(page.locator("[data-user-summary]")).toContainText("ADMIN");
    expect(await page.locator("body").innerText()).not.toContain("access_token");
    expect(await page.locator("body").innerText()).not.toContain("refresh_token");
    const login = await admin.api.post("/api/auth/login/", {
      data: { email, password: secondPassword },
    });
    expect(login.status()).toBe(200);

    page.once("dialog", async (dialog) => {
      confirmText = dialog.message();
      await dialog.accept();
    });
    await page
      .locator("table tbody tr", { hasText: email })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page.locator("table tbody tr", { hasText: email })).toHaveCount(0);
    expect(confirmText).toBe(`Delete account ${email}?`);
    const afterDelete = await admin.api.post("/api/auth/login/", {
      data: { email, password: secondPassword },
    });
    expect(afterDelete.status()).toBe(401);
  } finally {
    await admin.dispose();
  }
});

test("account refusals show API messages with no partial save", async ({ page }) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 !Refusal Store ${uniqueSuffix()}`,
    });
    const storeB = await seedStore(admin.api, admin.token);
    const existingEmail = `taken-${uniqueSuffix()}@example.com`;
    await seedAccount(admin.api, admin.token, {
      email: existingEmail,
      password: "taken-password-123",
      role: "BARISTA",
      store_ids: [],
    });
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/accounts";
    });
    const storeSelect = page.getByLabel("Store", { exact: true }).first();
    await expect(
      storeSelect.locator("option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await storeSelect.selectOption({ label: String(store.name) });
    await Promise.all([
      page.waitForRequest(
        (req) =>
          req.url().includes("/api/accounts/") &&
          new URL(req.url()).searchParams.get("store") === String(store.id),
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await page.getByRole("button", { name: "New account" }).click();
    const form = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Create account" }) });
    await form.getByLabel("Email", { exact: true }).fill(existingEmail);
    await form.getByLabel("Password", { exact: true }).fill("Strong-pass-9876!");
    await form.getByLabel("Role", { exact: true }).selectOption({ label: "BARISTA" });
    await form.getByRole("button", { name: "Create account" }).click();
    await expect(form.locator('[data-field-error="email"]')).toHaveText(
      "An account with this email already exists.",
    );
    await form
      .getByLabel("Email", { exact: true })
      .fill(`weak-${uniqueSuffix()}@example.com`);
    await form.getByLabel("Password", { exact: true }).fill("12345");
    await form.getByRole("button", { name: "Create account" }).click();
    await expect(form.locator('[data-field-error="password"]')).not.toHaveText("");
    const countAfter = await apiCall(
      admin.api,
      admin.token,
      "GET",
      `/api/accounts/?role=BARISTA&store=${String(store.id)}`,
    );
    expect(Number(countAfter.count)).toBe(0);

    const managerEmail = `escalate-${uniqueSuffix()}@example.com`;
    const managerPassword = "escalate-password-123";
    const managerAccount = await seedAccount(admin.api, admin.token, {
      email: managerEmail,
      password: managerPassword,
      role: "MANAGER",
      store_ids: [store.id],
    });
    const api = await request.newContext({ baseURL: API_ORIGIN });
    try {
      const manager = await apiSignIn(api, managerEmail, managerPassword);
      const escalation = await api.post("/api/accounts/", {
        headers: { Authorization: `Bearer ${manager.access_token}` },
        data: {
          email: `escalated-${uniqueSuffix()}@example.com`,
          password: "Strong-pass-9876!",
          role: "ADMIN",
          store_ids: [store.id],
        },
      });
      expect(escalation.status()).toBe(403);
      expect(String((await escalation.json()).detail)).toContain("role");
      const outside = await api.post("/api/accounts/", {
        headers: { Authorization: `Bearer ${manager.access_token}` },
        data: {
          email: `outside-${uniqueSuffix()}@example.com`,
          password: "Strong-pass-9876!",
          role: "BARISTA",
          store_ids: [storeB.id],
        },
      });
      expect(outside.status()).toBe(403);
      expect(String((await outside.json()).detail)).toContain(
        "outside your store access",
      );
    } finally {
      await api.dispose();
    }
    void managerAccount;

    const activeAdmins = await apiCall(
      admin.api,
      admin.token,
      "GET",
      "/api/accounts/?role=ADMIN&is_active=true",
    );
    if (Number(activeAdmins.count) === 1) {
      await storeSelect.selectOption({ label: "All stores" });
      await page
        .getByLabel("Role", { exact: true })
        .first()
        .selectOption({ label: "ADMIN" });
      await page
        .getByLabel("Active", { exact: true })
        .first()
        .selectOption({ label: "Active" });
      await page.getByRole("button", { name: "Apply filters" }).click();
      const adminRow = page.locator("table tbody tr", { hasText: ADMIN_EMAIL });
      await expect(adminRow).toHaveCount(1);
      page.once("dialog", async (dialog) => {
        await dialog.accept();
      });
      await adminRow.getByRole("button", { name: "Deactivate" }).click();
      await expect(page.locator("[data-error]")).toHaveText(
        "The last active admin cannot be deactivated or demoted.",
      );
      await expect(
        page.locator("table tbody tr", { hasText: ADMIN_EMAIL }),
      ).toContainText("Active");
    }
  } finally {
    await admin.dispose();
  }
});

test("a manager sees only scoped accounts and own store choices", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const storeA = await seedStore(admin.api, admin.token, {
      name: `0 !Scope A ${uniqueSuffix()}`,
    });
    const storeB = await seedStore(admin.api, admin.token, {
      name: `0 !Scope B ${uniqueSuffix()}`,
    });
    const manager = await seedStaff(admin, "MANAGER", [String(storeA.id)], "Mara");
    const otherEmail = `scoped-other-${uniqueSuffix()}@example.com`;
    await seedAccount(admin.api, admin.token, {
      email: otherEmail,
      password: "scoped-password-123",
      role: "BARISTA",
      store_ids: [storeB.id],
    });
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/accounts";
    });
    await expect(page.locator("table tbody tr", { hasText: manager.email })).toHaveCount(1);
    await expect(page.locator("table tbody tr", { hasText: otherEmail })).toHaveCount(0);
    const storeSelect = page.getByLabel("Store", { exact: true }).first();
    await expect(
      storeSelect.locator("option", { hasText: String(storeA.name) }),
    ).toHaveCount(1);
    const options = await storeSelect.locator("option").allTextContents();
    expect(options).toContain(String(storeA.name));
    expect(options).not.toContain(String(storeB.name));
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("no store assignments open stores and employees with empty states and accounts without error", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const barista = await seedAndSignInWithRole(admin, "BARISTA", []);
    await signIn(page, barista.email, barista.password);
    await page.evaluate(() => {
      window.location.hash = "#/stores";
    });
    await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
    await expect(page.locator("[data-error]")).toBeHidden();
    await page.evaluate(() => {
      window.location.hash = "#/employees";
    });
    await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
    await expect(page.locator("[data-error]")).toBeHidden();
    const manager = await seedAndSignInWithRole(admin, "MANAGER", []);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/#\/sign-in/);
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/accounts";
    });
    await expect(page.locator("[data-error]")).toBeHidden();
    await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
  } finally {
    await admin.dispose();
  }
});

/**
 * Seed one account with a chosen role and store list.
 *
 * @param {{ api: import("@playwright/test").APIRequestContext, token: string }} admin admin session
 * @param {string} role account role
 * @param {string[]} storeIds assigned store ids
 * @returns {Promise<{ email: string, password: string }>} seeded credentials
 */
async function seedAndSignInWithRole(admin, role, storeIds) {
  const email = `${role.toLowerCase()}-nostore-${uniqueSuffix()}@example.com`;
  const password = "nostore-password-123";
  await seedAccount(admin.api, admin.token, {
    email,
    password,
    role,
    store_ids: storeIds,
    first_name: "No",
    last_name: "Store",
  });
  return { email, password };
}

test("stores list filters by name, allows allowed roles to create and edit, and only admin deletes", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const storeName = `Store UI ${uniqueSuffix()}`;
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/stores";
    });
    await page.getByRole("button", { name: "New store" }).click();
    const createForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Create store" }) });
    await createForm.getByLabel("Name", { exact: true }).fill(storeName);
    await createForm.getByLabel("Address").fill("1 Test Way");
    await createForm.getByLabel("Postal code").fill("54321");
    await createForm.getByRole("button", { name: "Create store" }).click();
    await page
      .getByLabel("Name", { exact: true })
      .first()
      .fill(storeName);
    await Promise.all([
      page.waitForRequest(
        (req) =>
          req.url().includes("/api/stores/") &&
          new URL(req.url()).searchParams.get("name") === storeName,
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    const row = page.locator("table tbody tr", { hasText: storeName });
    await expect(row).toContainText("1 Test Way");
    await row.getByRole("button", { name: "Edit" }).click();
    const editForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Save store" }) });
    await editForm.getByLabel("Address").fill("2 Test Way");
    await editForm.getByRole("button", { name: "Save store" }).click();
    await expect(
      page.locator("table tbody tr", { hasText: storeName }),
    ).toContainText("2 Test Way");
    let confirmText = "";
    page.once("dialog", async (dialog) => {
      confirmText = dialog.message();
      await dialog.accept();
    });
    await page
      .locator("table tbody tr", { hasText: storeName })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(
      page.locator("table tbody tr", { hasText: storeName }),
    ).toHaveCount(0);
    expect(confirmText).toBe(`Delete store ${storeName}?`);

    const regional = await seedStaff(admin, "REGIONAL_MANAGER", [], "Rhea");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/#\/sign-in/);
    await signIn(page, regional.email, regional.password);
    await page.evaluate(() => {
      window.location.hash = "#/stores";
    });
    await expect(page.getByRole("button", { name: "New store" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
    await page.getByRole("button", { name: "New store" }).click();
    const regionalForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Create store" }) });
    const regionalStore = `Regional Store ${uniqueSuffix()}`;
    await regionalForm.getByLabel("Name", { exact: true }).fill(regionalStore);
    await regionalForm.getByLabel("Address").fill("3 Regional Way");
    await regionalForm.getByLabel("Postal code").fill("11111");
    await regionalForm.getByRole("button", { name: "Create store" }).click();
    await page.getByLabel("Name", { exact: true }).first().fill(regionalStore);
    await Promise.all([
      page.waitForRequest(
        (req) =>
          req.url().includes("/api/stores/") &&
          new URL(req.url()).searchParams.get("name") === regionalStore,
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(
      page.locator("table tbody tr", { hasText: regionalStore }),
    ).toHaveCount(1);

    const createdList = await apiCall(
      admin.api,
      admin.token,
      "GET",
      `/api/stores/?name=${encodeURIComponent(regionalStore)}`,
    );
    const regionalStoreId = String(createdList.results[0].id);
    const manager = await seedStaff(admin, "MANAGER", [regionalStoreId], "Manny");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/#\/sign-in/);
    await signIn(page, manager.email, manager.password);
    await page.evaluate(() => {
      window.location.hash = "#/stores";
    });
    await expect(page.getByRole("button", { name: "New store" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});

test("employees list shows Email only when returned, creates a profile omitting linked accounts, edits hire date, and barista has no write controls", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `0 !Employee Store ${uniqueSuffix()}`,
    });
    const linkedEmail = `a-linked-${uniqueSuffix()}@example.com`;
    const linkedPassword = "linked-password-123";
    const linkedAccount = await seedAccount(admin.api, admin.token, {
      email: linkedEmail,
      password: linkedPassword,
      role: "BARISTA",
      store_ids: [store.id],
      first_name: "Liam",
      last_name: "Worker",
    });
    await seedEmployee(admin.api, admin.token, {
      user_id: linkedAccount.id,
      hire_date: "2026-01-15",
    });
    const unlinkedEmail = `a-unlinked-${uniqueSuffix()}@example.com`;
    await seedAccount(admin.api, admin.token, {
      email: unlinkedEmail,
      password: "unlinked-password-123",
      role: "BARISTA",
      store_ids: [store.id],
      first_name: "Una",
      last_name: "Profile",
    });
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.evaluate(() => {
      window.location.hash = "#/employees";
    });
    const storeSelect = page.getByLabel("Store", { exact: true }).first();
    await expect(
      storeSelect.locator("option", { hasText: String(store.name) }),
    ).toHaveCount(1);
    await storeSelect.selectOption({ label: String(store.name) });
    await Promise.all([
      page.waitForRequest(
        (req) =>
          req.url().includes("/api/employees/") &&
          new URL(req.url()).searchParams.get("store") === String(store.id),
      ),
      page.getByRole("button", { name: "Apply filters" }).click(),
    ]);
    await expect(page.locator("table thead th")).toHaveText([
      "Name",
      "Email",
      "Hire date",
      "Actions",
    ]);
    await page.getByRole("button", { name: "Add employee" }).click();
    const createForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Add employee" }) });
    const accountSelect = createForm.getByLabel("Account");
    await expect(
      accountSelect.locator("option", { hasText: linkedEmail }),
    ).toHaveCount(0);
    await expect(
      accountSelect.locator("option", { hasText: unlinkedEmail }),
    ).toHaveCount(1);
    await accountSelect.selectOption({ label: unlinkedEmail });
    await createForm.getByLabel("Hire date").fill("2026-02-20");
    await createForm.getByRole("button", { name: "Add employee" }).click();
    const row = page.locator("table tbody tr", { hasText: unlinkedEmail });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Una Profile");
    await expect(row).toContainText("2026-02-20");
    await row.getByRole("button", { name: "Edit" }).click();
    const editForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Save employee" }) });
    await editForm.getByLabel("Hire date").fill("2026-03-01");
    await editForm.getByRole("button", { name: "Save employee" }).click();
    await expect(
      page.locator("table tbody tr", { hasText: unlinkedEmail }),
    ).toContainText("2026-03-01");

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/#\/sign-in/);
    await signIn(page, linkedEmail, linkedPassword);
    await page.evaluate(() => {
      window.location.hash = "#/employees";
    });
    await expect(
      page.locator("table tbody tr", { hasText: "Liam Worker" }),
    ).toHaveCount(1);
    const headings = await page.locator("table thead th").allTextContents();
    expect(headings).not.toContain("Email");
    expect(headings).toEqual(["Name", "Hire date", "Actions"]);
    await expect(page.getByRole("button", { name: "Add employee" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
  } finally {
    await admin.dispose();
  }
});
