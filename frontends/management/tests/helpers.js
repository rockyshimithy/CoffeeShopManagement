import { request } from "@playwright/test";

export const API_ORIGIN = "http://127.0.0.1:8000";
export const WEB_ORIGIN = "http://127.0.0.1:4173";
export const ADMIN_EMAIL =
  process.env.MANAGEMENT_E2E_ADMIN_EMAIL ?? "e2e-admin@example.com";
export const ADMIN_PASSWORD =
  process.env.MANAGEMENT_E2E_ADMIN_PASSWORD ?? "e2e-password-123";

/**
 * Return a unique suffix so seeded records never collide across runs.
 *
 * @returns {string} unique text
 */
export function uniqueSuffix() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Sign in as the seeded admin through the real login route.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context on the API origin
 * @returns {Promise<Record<string, unknown>>} login response with tokens and profile
 */
export async function adminLogin(api) {
  const response = await api.post("/api/auth/login/", {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  if (!response.ok()) {
    throw new Error(`Admin sign in failed with ${response.status()}`);
  }
  return response.json();
}

/**
 * Create one authenticated request context and admin token for seeding.
 *
 * @returns {Promise<{ api: import("@playwright/test").APIRequestContext, token: string, profile: Record<string, unknown>, dispose: () => Promise<void> }>} seeding session
 */
export async function createAdminSession() {
  const api = await request.newContext({ baseURL: API_ORIGIN });
  const session = await adminLogin(api);
  return {
    api,
    token: String(session.access_token),
    profile: session,
    dispose: () => api.dispose(),
  };
}

/**
 * Call one staff API route with an optional bearer token.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context on the API origin
 * @param {string | null} token bearer access token
 * @param {string} method HTTP method
 * @param {string} path API path
 * @param {unknown} [data] JSON request body
 * @returns {Promise<unknown>} parsed response body, or null for 204
 */
export async function apiCall(api, token, method, path, data) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await api.fetch(path, { method, headers, data });
  if (response.status() === 204) {
    return null;
  }
  const text = await response.text();
  let body = null;
  if (text !== "") {
    body = JSON.parse(text);
  }
  if (!response.ok()) {
    throw new Error(`${method} ${path} failed with ${response.status()}: ${text}`);
  }
  return body;
}

/**
 * Sign in one API session and return the token response.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context on the API origin
 * @param {string} email account email
 * @param {string} password account password
 * @returns {Promise<Record<string, unknown>>} login response
 */
export async function apiSignIn(api, email, password) {
  const response = await api.post("/api/auth/login/", {
    data: { email, password },
  });
  if (!response.ok()) {
    throw new Error(`Sign in failed for ${email} with ${response.status()}`);
  }
  return response.json();
}

/**
 * Seed one store through the admin API.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context
 * @param {string} token admin bearer token
 * @param {Record<string, unknown>} [overrides] store field overrides
 * @returns {Promise<Record<string, unknown>>} created store
 */
export async function seedStore(api, token, overrides = {}) {
  const suffix = uniqueSuffix();
  const payload = {
    name: `Store ${suffix}`,
    address: "12 Main Street",
    postal_code: "12345",
    ...overrides,
  };
  return /** @type {Promise<Record<string, unknown>>} */ (
    apiCall(api, token, "POST", "/api/stores/", payload)
  );
}

/**
 * Seed one account through the admin API.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context
 * @param {string} token admin bearer token
 * @param {Record<string, unknown>} [overrides] account field overrides
 * @returns {Promise<Record<string, unknown>>} created account
 */
export async function seedAccount(api, token, overrides = {}) {
  const suffix = uniqueSuffix();
  const payload = {
    email: `user-${suffix}@example.com`,
    password: "seed-password-123",
    role: "BARISTA",
    store_ids: [],
    first_name: "Seed",
    last_name: `User ${suffix}`,
    ...overrides,
  };
  return /** @type {Promise<Record<string, unknown>>} */ (
    apiCall(api, token, "POST", "/api/accounts/", payload)
  );
}

/**
 * Seed one employee profile through the admin API.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context
 * @param {string} token admin bearer token
 * @param {Record<string, unknown>} payload employee fields with user_id and hire_date
 * @returns {Promise<Record<string, unknown>>} created employee
 */
export async function seedEmployee(api, token, payload) {
  return /** @type {Promise<Record<string, unknown>>} */ (
    apiCall(api, token, "POST", "/api/employees/", payload)
  );
}

/**
 * Seed one shift through the admin API.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context
 * @param {string} token admin bearer token
 * @param {Record<string, unknown>} payload shift fields
 * @returns {Promise<Record<string, unknown>>} created shift
 */
export async function seedShift(api, token, payload) {
  return /** @type {Promise<Record<string, unknown>>} */ (
    apiCall(api, token, "POST", "/api/shifts/", payload)
  );
}

/**
 * Seed one product through the admin API.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context
 * @param {string} token admin bearer token
 * @param {Record<string, unknown>} [overrides] product field overrides
 * @returns {Promise<Record<string, unknown>>} created product
 */
export async function seedProduct(api, token, overrides = {}) {
  const suffix = uniqueSuffix();
  const payload = {
    name: `Product ${suffix}`,
    unit: "unit",
    price: "2.50",
    sellable: true,
    description: "",
    ...overrides,
  };
  return /** @type {Promise<Record<string, unknown>>} */ (
    apiCall(api, token, "POST", "/api/products/", payload)
  );
}

/**
 * Record one stock movement through the admin API.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context
 * @param {string} token admin bearer token
 * @param {Record<string, unknown>} payload movement fields
 * @returns {Promise<Record<string, unknown>>} movement response with stock and event
 */
export async function recordMovement(api, token, payload) {
  return /** @type {Promise<Record<string, unknown>>} */ (
    apiCall(api, token, "POST", "/api/stock/movements/", payload)
  );
}

/**
 * Record one stock count through the admin API.
 *
 * @param {import("@playwright/test").APIRequestContext} api request context
 * @param {string} token admin bearer token
 * @param {Record<string, unknown>} payload count fields
 * @returns {Promise<Record<string, unknown>>} count response with stock and event
 */
export async function recordCount(api, token, payload) {
  return /** @type {Promise<Record<string, unknown>>} */ (
    apiCall(api, token, "POST", "/api/stock/counts/", payload)
  );
}

/**
 * Sign in through the browser form and wait for the default route.
 *
 * @param {import("@playwright/test").Page} page browser page
 * @param {string} email account email
 * @param {string} password account password
 * @returns {Promise<void>} resolves after the default route opens
 */
export async function signIn(page, email, password) {
  await page.goto("/#/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/#\/shifts/);
}
