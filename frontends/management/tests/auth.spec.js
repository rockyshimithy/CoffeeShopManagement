import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  createAdminSession,
  seedAccount,
  seedStore,
  signIn,
  uniqueSuffix,
  WEB_ORIGIN,
} from "./helpers.js";

const SESSION_KEY = "management.session.v1";
const SESSION_ENDED_NOTICE = "Your session has ended. Sign in again.";
const CONNECTION_MESSAGE =
  "Cannot reach the server. Check your connection and select Retry.";
const SERVER_MESSAGE =
  "The server could not complete the request. Select Retry to try again.";
const SHIFTS_SCREEN = fileURLToPath(
  new URL("../src/screens/shifts.js", import.meta.url),
);

/**
 * Fulfill one cross-origin JSON response with the CORS header the browser needs.
 *
 * @param {import("@playwright/test").Route} route route to fulfill
 * @param {number} status HTTP status code
 * @param {Record<string, unknown>} payload JSON body
 * @returns {Promise<void>} resolves after fulfill
 */
async function fulfillJson(route, status, payload) {
  await route.fulfill({
    status,
    contentType: "application/json",
    headers: { "access-control-allow-origin": WEB_ORIGIN },
    body: JSON.stringify(payload),
  });
}

/**
 * Read the stored session record from the page local storage.
 *
 * @param {import("@playwright/test").Page} page browser page
 * @returns {Promise<Record<string, unknown> | null>} parsed stored session, or null
 */
async function readStored(page) {
  const raw = await page.evaluate((key) => window.localStorage.getItem(key), SESSION_KEY);
  return raw === null ? null : JSON.parse(raw);
}

test("sign in shows the profile, role, store assignments, and opens #/shifts", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const store = await seedStore(admin.api, admin.token, {
      name: `Store ${uniqueSuffix()}`,
    });
    const email = `manager-${uniqueSuffix()}@example.com`;
    await seedAccount(admin.api, admin.token, {
      email,
      password: "manager-password-123",
      role: "MANAGER",
      store_ids: [store.id],
      first_name: "Mina",
      last_name: "Manager",
    });
    await signIn(page, email, "manager-password-123");
    await expect(page).toHaveURL(/#\/shifts/);
    await expect(page.locator("header")).toContainText("Mina Manager");
    await expect(page.locator("header")).toContainText("MANAGER");
    await page.getByRole("link", { name: "Profile" }).click();
    await expect(page).toHaveURL(/#\/profile/);
    await expect(page.locator("[data-profile-role]")).toHaveText("MANAGER");
    await expect(page.locator("[data-profile-stores]")).toContainText(
      String(store.name),
    );
    await expect(page.getByLabel("First name")).toHaveValue("Mina");
  } finally {
    await admin.dispose();
  }
});

test("wrong email and wrong password show identical text", async ({ page }) => {
  await page.goto("/#/sign-in");
  await page.getByLabel("Email").fill(`missing-${uniqueSuffix()}@example.com`);
  await page.getByLabel("Password").fill("wrong-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("[data-error]")).toBeVisible();
  const wrongEmailText = ((await page.locator("[data-error]").textContent()) ?? "").trim();
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password").fill("wrong-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("[data-error]")).toHaveText(wrongEmailText);
  expect(wrongEmailText.length).toBeGreaterThan(0);
  expect(await readStored(page)).toBeNull();
});

test("a throttled sign in shows the API detail, stops retries, and offers no Retry control", async ({
  page,
}) => {
  let loginPosts = 0;
  await page.route("**/api/auth/login/", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    loginPosts += 1;
    await fulfillJson(route, 429, {
      detail: "Request was throttled. Expected available in 60 seconds.",
    });
  });
  await page.goto("/#/sign-in");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("[data-error]")).toHaveText(
    "Request was throttled. Expected available in 60 seconds.",
  );
  await page.waitForTimeout(1000);
  expect(loginPosts).toBe(1);
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
  const text = (await page.locator("body").innerText()).toLowerCase();
  expect(text).not.toContain("access_token");
  expect(text).not.toContain("refresh_token");
  expect(await readStored(page)).toBeNull();
});

test("a throttled renewal shows the API detail, stops retries, and offers no Retry control", async ({
  page,
}) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  let refreshPosts = 0;
  await page.route("**/api/auth/refresh/", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    refreshPosts += 1;
    await fulfillJson(route, 429, { detail: "Request was throttled." });
  });
  await page.reload();
  await expect(page.locator("[data-error]")).toHaveText("Request was throttled.");
  await page.waitForTimeout(1000);
  expect(refreshPosts).toBe(1);
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
  const text = (await page.locator("body").innerText()).toLowerCase();
  expect(text).not.toContain("access_token");
  expect(text).not.toContain("refresh_token");
  const stored = await readStored(page);
  expect(stored).not.toBeNull();
  expect(typeof stored.refreshToken).toBe("string");
});

test("reload restores the session from a stored refresh token", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  const stored = await readStored(page);
  expect(Object.keys(stored).sort()).toEqual(["epoch", "refreshToken"]);
  expect(typeof stored.refreshToken).toBe("string");
  expect(Number.isInteger(stored.epoch)).toBe(true);
  await page.reload();
  await expect(page).toHaveURL(/#\/shifts/);
  await expect(page.locator("[data-user-summary]")).toContainText("ADMIN");
  await expect(page.locator("form")).toHaveCount(0);
  expect(await page.evaluate(() => window.sessionStorage.length)).toBe(0);
});

test("reopening the site in a new tab restores the session without credentials", async ({
  page,
  context,
}) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  const second = await context.newPage();
  await second.goto("/");
  await expect(second).toHaveURL(/#\/shifts/);
  await expect(second.locator("[data-user-summary]")).toContainText("ADMIN");
  await expect(second.getByLabel("Password")).toHaveCount(0);
  await second.close();
});

test("access token expiry causes one renewal and one successful retry", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const email = `expiry-${uniqueSuffix()}@example.com`;
    await seedAccount(admin.api, admin.token, {
      email,
      password: "expiry-password-123",
      role: "BARISTA",
      store_ids: [],
      first_name: "Ed",
      last_name: "Expiry",
    });
    await signIn(page, email, "expiry-password-123");
    await page.getByRole("link", { name: "Profile" }).click();
    await expect(page.locator("[data-profile-role]")).toHaveText("BARISTA");
    let refreshPosts = 0;
    let patchRequests = 0;
    let patchSuccesses = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/auth/refresh/") && request.method() === "POST") {
        refreshPosts += 1;
      }
      if (request.url().includes("/api/auth/me/") && request.method() === "PATCH") {
        patchRequests += 1;
      }
    });
    page.on("response", (response) => {
      if (response.url().includes("/api/auth/me/") && response.request().method() === "PATCH" && response.status() === 200) {
        patchSuccesses += 1;
      }
    });
    await page.waitForTimeout(11500);
    await page.getByLabel("First name").fill("Renewed");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.locator(".status")).toHaveText("Saved.");
    expect(refreshPosts).toBe(1);
    expect(patchRequests).toBe(2);
    expect(patchSuccesses).toBe(1);
    await expect(page.locator("[data-user-summary]")).toContainText("Renewed");
  } finally {
    await admin.dispose();
  }
});

test("two tabs hitting expiry at the same moment produce exactly one refresh", async ({
  page,
  context,
}) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  const second = await context.newPage();
  await second.goto("/");
  await expect(second.locator("[data-user-summary]")).toContainText("ADMIN");
  await expect(page.locator("[data-user-summary]")).toContainText("ADMIN");
  let refreshPosts = 0;
  context.on("request", (request) => {
    if (request.url().includes("/api/auth/refresh/") && request.method() === "POST") {
      refreshPosts += 1;
    }
  });
  await page.waitForTimeout(11500);
  await Promise.all([
    page.getByRole("link", { name: "Profile" }).click(),
    second.getByRole("link", { name: "Profile" }).click(),
  ]);
  await expect(page.locator("[data-profile-role]")).toHaveText("ADMIN");
  await expect(second.locator("[data-profile-role]")).toHaveText("ADMIN");
  expect(refreshPosts).toBe(1);
  await second.close();
});

test("sign out in one tab clears the other tab immediately", async ({
  page,
  context,
}) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  const second = await context.newPage();
  await second.goto("/");
  await expect(second.locator("[data-user-summary]")).toContainText("ADMIN");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/#\/sign-in/);
  await expect(second).toHaveURL(/#\/sign-in/);
  await expect(second.locator("header")).toHaveCount(0);
  await expect(second.getByLabel("Email")).toBeVisible();
  expect(await readStored(second)).toBeNull();
  await second.close();
});

test("sign out with an unreachable API clears local state and shows the revocation notice", async ({
  page,
}) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.route("**/api/auth/logout/", (route) => route.abort());
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/#\/sign-in/);
  await expect(page.locator(".notice")).toContainText(
    "revocation could not be confirmed",
  );
  expect(await readStored(page)).toBeNull();
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("a 401 from renewal clears the session and shows the session-ended notice", async ({
  page,
}) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.route("**/api/auth/refresh/", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    await fulfillJson(route, 401, { detail: "Invalid refresh token." });
  });
  await page.reload();
  await expect(page).toHaveURL(/#\/sign-in/);
  await expect(page.locator(".notice")).toHaveText(SESSION_ENDED_NOTICE);
  expect(await readStored(page)).toBeNull();
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
});

test("a corrupt stored token clears the session and shows the session-ended notice", async ({
  page,
}) => {
  await page.goto("/#/sign-in");
  await page.evaluate(
    ([key]) => window.localStorage.setItem(key, "{not-json"),
    [SESSION_KEY],
  );
  await page.reload();
  await expect(page).toHaveURL(/#\/sign-in/);
  await expect(page.locator(".notice")).toHaveText(SESSION_ENDED_NOTICE);
  expect(await readStored(page)).toBeNull();
});

test("the stored object holds only refreshToken and epoch and the access token never leaks", async ({
  page,
}) => {
  const consoleMessages = [];
  page.on("console", (message) => consoleMessages.push(message.text()));
  await page.goto("/#/sign-in");
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/auth/login/") &&
      response.request().method() === "POST",
  );
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  const loginResponse = await responsePromise;
  const payload = await loginResponse.json();
  const accessToken = String(payload.access_token);
  await expect(page).toHaveURL(/#\/shifts/);
  const storedRaw = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    SESSION_KEY,
  );
  expect(storedRaw).not.toContain(accessToken);
  const stored = JSON.parse(String(storedRaw));
  expect(Object.keys(stored).sort()).toEqual(["epoch", "refreshToken"]);
  expect(await page.evaluate(() => window.sessionStorage.length)).toBe(0);
  expect(await page.evaluate(() => document.cookie)).toBe("");
  expect(page.url()).not.toContain(accessToken);
  expect(await page.locator("body").innerText()).not.toContain(accessToken);
  await page.waitForTimeout(300);
  expect(consoleMessages.join("\n")).not.toContain(accessToken);
});

test("a profile password change adopts the returned pair and keeps the user signed in", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const email = `pw-${uniqueSuffix()}@example.com`;
    const oldPassword = "old-password-123";
    const newPassword = "new-password-456";
    await seedAccount(admin.api, admin.token, {
      email,
      password: oldPassword,
      role: "BARISTA",
      store_ids: [],
      first_name: "Paula",
      last_name: "Password",
    });
    await signIn(page, email, oldPassword);
    const before = await readStored(page);
    await page.getByRole("link", { name: "Profile" }).click();
    await page.getByLabel("New password").fill(newPassword);
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.locator(".status").first()).toBeVisible();
    await expect(page.locator(".status").first()).toHaveText("Saved.");
    await expect(page.locator("[data-user-summary]")).toContainText("Paula Password");
    const after = await readStored(page);
    expect(after.refreshToken).not.toBe(before.refreshToken);
    expect(Number(after.epoch)).toBeGreaterThan(Number(before.epoch));
    await page.reload();
    await expect(page).toHaveURL(/#\/profile/);
    await expect(page.locator("[data-user-summary]")).toContainText("Paula Password");
    const oldLogin = await admin.api.post("/api/auth/login/", {
      data: { email, password: oldPassword },
    });
    expect(oldLogin.status()).toBe(401);
  } finally {
    await admin.dispose();
  }
});

test("profile edits show Saved. and update the header summary; field errors keep entered values", async ({
  page,
}) => {
  const admin = await createAdminSession();
  try {
    const otherEmail = `taken-${uniqueSuffix()}@example.com`;
    await seedAccount(admin.api, admin.token, {
      email: otherEmail,
      password: "taken-password-123",
      role: "BARISTA",
      store_ids: [],
    });
    const store = await seedStore(admin.api, admin.token, {
      name: `Profile Store ${uniqueSuffix()}`,
    });
    const email = `profile-${uniqueSuffix()}@example.com`;
    await seedAccount(admin.api, admin.token, {
      email,
      password: "profile-password-123",
      role: "MANAGER",
      store_ids: [store.id],
      first_name: "Pat",
      last_name: "Profile",
    });
    await signIn(page, email, "profile-password-123");
    await page.getByRole("link", { name: "Profile" }).click();
    await expect(page.locator("[data-profile-role]")).toHaveText("MANAGER");
    await expect(page.locator("[data-profile-stores]")).toContainText(
      String(store.name),
    );
    await page.getByLabel("First name").fill("Edited");
    await page.getByLabel("Last name").fill("Name");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.locator(".status").first()).toBeVisible();
    await expect(page.locator(".status").first()).toHaveText("Saved.");
    await expect(page.locator("[data-user-summary]")).toContainText("Edited Name");
    await page.getByLabel("Email").fill(otherEmail);
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.locator('[data-field-error="email"]')).toBeVisible();
    await expect(page.locator('[data-field-error="email"]')).not.toHaveText("");
    await expect(page.getByLabel("Email")).toHaveValue(otherEmail);
    await expect(page.getByLabel("First name")).toHaveValue("Edited");
  } finally {
    await admin.dispose();
  }
});

test("a renewal network failure shows the connection message with a manual Retry and no loop", async ({
  page,
}) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  let refreshPosts = 0;
  await page.route("**/api/auth/refresh/", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    refreshPosts += 1;
    await route.abort();
  });
  await page.reload();
  await expect(page.locator("[data-error]")).toHaveText(CONNECTION_MESSAGE);
  const retry = page.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();
  const countAtFailure = refreshPosts;
  await page.waitForTimeout(1000);
  expect(refreshPosts).toBe(countAtFailure);
  await page.unroute("**/api/auth/refresh/");
  await retry.click();
  await expect(page).toHaveURL(/#\/shifts/);
  await expect(page.locator("[data-user-summary]")).toContainText("ADMIN");
});

test("a 5xx response during renewal shows the server message with a manual Retry and no loop", async ({
  page,
}) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  let refreshPosts = 0;
  await page.route("**/api/auth/refresh/", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    refreshPosts += 1;
    await fulfillJson(route, 500, { detail: "boom" });
  });
  await page.reload();
  await expect(page.locator("[data-error]")).toHaveText(SERVER_MESSAGE);
  const retry = page.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();
  const countAtFailure = refreshPosts;
  await page.waitForTimeout(1000);
  expect(refreshPosts).toBe(countAtFailure);
  await page.unroute("**/api/auth/refresh/");
  await retry.click();
  await expect(page).toHaveURL(/#\/shifts/);
  await expect(page.locator("[data-user-summary]")).toContainText("ADMIN");
});

test("a signed-in user with no store assignments sees #/shifts open with an empty state", async ({
  page,
}) => {
  test.skip(!existsSync(SHIFTS_SCREEN), "shifts screen lands in T028");
  const admin = await createAdminSession();
  try {
    const email = `nostore-${uniqueSuffix()}@example.com`;
    await seedAccount(admin.api, admin.token, {
      email,
      password: "nostore-password-123",
      role: "BARISTA",
      store_ids: [],
    });
    await signIn(page, email, "nostore-password-123");
    await expect(page).toHaveURL(/#\/shifts/);
    await expect(page.locator("[data-empty]")).toHaveText("Nothing to show.");
    await expect(page.locator("[data-error]")).toBeHidden();
  } finally {
    await admin.dispose();
  }
});
