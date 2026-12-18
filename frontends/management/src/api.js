import { isValidApiOrigin } from "./origin.js";

/** @type {number} */
export const PAGE_SIZE = 20;

/** @type {string} */
export const SERVER_ERROR_MESSAGE =
  "The server could not complete the request. Select Retry to try again.";

/** @type {string} */
export const CONNECTION_ERROR_MESSAGE =
  "Cannot reach the server. Check your connection and select Retry.";

/** @type {string} */
export const SESSION_ENDED_MESSAGE = "Your session has ended. Sign in again.";

let apiOrigin = "";
let renewalHook = null;

class ApiError extends Error {
  /**
   * @param {number} status HTTP status, or zero for a network failure
   * @param {string} detail display message
   * @param {Record<string, string>} fields field name to message map
   * @param {string} kind one of api, network, server, throttled, unauthorized
   */
  constructor(status, detail, fields, kind) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.fields = fields;
    this.kind = kind;
    this.retry = null;
  }
}

/**
 * Set the validated API origin used to build every request URL.
 *
 * @param {string} origin one exact http or https origin
 * @returns {void}
 */
export function setApiOrigin(origin) {
  if (!isValidApiOrigin(origin)) {
    throw new Error("Invalid API origin.");
  }
  apiOrigin = origin;
}

/**
 * Register the session hooks that supply the access token and coordinate renewal.
 *
 * The hook object supplies getAccessToken, renew, and optionally expire. The
 * api module does not import session.js, so there is no import cycle.
 *
 * @param {{ getAccessToken: () => string | null, renew: (usedToken: string | null) => Promise<string | null>, expire?: () => void } | null} hooks session hooks
 * @returns {void}
 */
export function registerRenewalHook(hooks) {
  renewalHook = hooks;
}

/**
 * Build one request URL from the configured origin, path, and query object.
 *
 * @param {string} path API path starting with a slash
 * @param {Record<string, unknown> | undefined} query query parameters
 * @returns {string} absolute request URL
 */
function buildUrl(path, query) {
  let url = `${apiOrigin}${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      params.set(key, String(value));
    }
    const text = params.toString();
    if (text !== "") {
      url = `${url}?${text}`;
    }
  }
  return url;
}

/**
 * Read the current access token through the registered session hook.
 *
 * @returns {string | null} current access token, or null
 */
function currentAccessToken() {
  if (!renewalHook || typeof renewalHook.getAccessToken !== "function") {
    return null;
  }
  const token = renewalHook.getAccessToken();
  return typeof token === "string" && token !== "" ? token : null;
}

/**
 * Send one fetch request with the bearer header only when a token is given.
 *
 * @param {string} url absolute request URL
 * @param {string} method HTTP method
 * @param {unknown} body request body object, or undefined
 * @param {string | null} token access token for protected calls
 * @returns {Promise<Response>} fetch response
 */
async function sendRequest(url, method, body, token) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token !== null) {
    headers.Authorization = `Bearer ${token}`;
  }
  try {
    return await fetch(url, {
      method,
      headers,
      credentials: "omit",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, CONNECTION_ERROR_MESSAGE, {}, "network");
  }
}

/**
 * Read one string detail field from an error payload.
 *
 * @param {unknown} payload parsed response body
 * @returns {string} detail text, or empty text
 */
function detailOf(payload) {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    const detail = /** @type {Record<string, unknown>} */ (payload).detail;
    if (typeof detail === "string") {
      return detail;
    }
  }
  return "";
}

/**
 * Normalize one non-success response into an ApiError.
 *
 * @param {number} status HTTP status code
 * @param {unknown} payload parsed response body
 * @returns {ApiError} normalized error
 */
function normalizeError(status, payload) {
  if (status >= 500) {
    return new ApiError(status, SERVER_ERROR_MESSAGE, {}, "server");
  }
  if (status === 429) {
    return new ApiError(status, detailOf(payload), {}, "throttled");
  }
  if (status === 401) {
    return new ApiError(401, detailOf(payload), {}, "api");
  }
  const fields = {};
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    for (const [key, value] of Object.entries(payload)) {
      if (key === "detail") {
        continue;
      }
      if (Array.isArray(value)) {
        fields[key] = value.map((item) => String(item)).join(" ");
      } else if (value !== null && value !== undefined) {
        fields[key] = String(value);
      }
    }
  }
  let detail = detailOf(payload);
  if (detail === "" && status !== 400) {
    detail = `Request failed with status ${status}.`;
  }
  return new ApiError(status, detail, fields, "api");
}

/**
 * Parse one fetch response into JSON data or an ApiError.
 *
 * @param {Response} response fetch response
 * @returns {Promise<unknown>} parsed JSON body, or null for an empty response
 */
async function parseResponse(response) {
  let payload = null;
  if (response.status !== 204) {
    const text = await response.text();
    if (text !== "") {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }
  }
  if (response.ok) {
    return payload;
  }
  throw normalizeError(response.status, payload);
}

/**
 * Call the coordinated renewal hook once and return the new access token.
 *
 * @param {string | null} usedToken the access token the failed request sent
 * @returns {Promise<string | null>} new access token, or null when renewal failed
 */
async function renewOnce(usedToken) {
  if (!renewalHook || typeof renewalHook.renew !== "function") {
    return null;
  }
  const token = await renewalHook.renew(usedToken);
  return typeof token === "string" && token !== "" ? token : null;
}

/**
 * Perform one API request with origin URL building, bearer auth, and one renewal retry.
 *
 * @param {string} path API path starting with a slash
 * @param {{ method?: string, body?: unknown, query?: Record<string, unknown>, auth?: boolean, retryOnUnauthorized?: boolean }} options request options
 * @returns {Promise<unknown>} parsed response body, or null for 204
 */
async function performRequest(path, options) {
  const {
    method = "GET",
    body,
    query,
    auth = true,
    retryOnUnauthorized = true,
  } = options;
  if (!isValidApiOrigin(apiOrigin)) {
    throw new ApiError(0, CONNECTION_ERROR_MESSAGE, {}, "network");
  }
  const url = buildUrl(path, query);
  const sentToken = auth ? currentAccessToken() : null;
  let response = await sendRequest(url, method, body, sentToken);
  if (response.status === 401 && auth && retryOnUnauthorized) {
    const renewed = await renewOnce(sentToken);
    if (renewed === null) {
      throw new ApiError(401, SESSION_ENDED_MESSAGE, {}, "unauthorized");
    }
    response = await sendRequest(url, method, body, renewed);
    if (response.status === 401) {
      if (renewalHook && typeof renewalHook.expire === "function") {
        renewalHook.expire();
      }
      throw new ApiError(401, SESSION_ENDED_MESSAGE, {}, "unauthorized");
    }
  }
  return parseResponse(response);
}

/**
 * Send one API request and attach a manual retry callback on server or network failures.
 *
 * @param {string} path API path starting with a slash
 * @param {{ method?: string, body?: unknown, query?: Record<string, unknown>, auth?: boolean, retryOnUnauthorized?: boolean }} [options] request options
 * @returns {Promise<unknown>} parsed response body, or null for 204
 */
export async function apiRequest(path, options = {}) {
  try {
    return await performRequest(path, options);
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.kind === "server" || error.kind === "network")
    ) {
      error.retry = () => apiRequest(path, options);
    }
    throw error;
  }
}

/**
 * Return the display message for one thrown error.
 *
 * @param {unknown} error thrown error value
 * @returns {string} display text per the contract error table
 */
export function errorMessage(error) {
  if (!error || typeof error !== "object") {
    return "";
  }
  const typed = /** @type {{ kind?: string, detail?: string }} */ (error);
  if (typed.kind === "network") {
    return CONNECTION_ERROR_MESSAGE;
  }
  if (typed.kind === "server") {
    return SERVER_ERROR_MESSAGE;
  }
  return typeof typed.detail === "string" ? typed.detail : "";
}

/**
 * Return the field error map for one thrown error.
 *
 * @param {unknown} error thrown error value
 * @returns {Record<string, string>} field name to message map, empty when none
 */
export function errorFields(error) {
  if (!error || typeof error !== "object") {
    return {};
  }
  const fields = /** @type {{ fields?: Record<string, string> }} */ (error).fields;
  return fields && typeof fields === "object" ? fields : {};
}

/**
 * Return whether an error offers a manual Retry control per the error table.
 *
 * @param {unknown} error thrown error value
 * @returns {boolean} true for 5xx server errors and network failures
 */
export function isRetryableError(error) {
  if (!error || typeof error !== "object") {
    return false;
  }
  const kind = /** @type {{ kind?: string }} */ (error).kind;
  return kind === "server" || kind === "network";
}

/**
 * Compute the number of pages for one API count at the fixed page size.
 *
 * @param {unknown} count API count value
 * @returns {number} total page count, at least 1
 */
export function pageCount(count) {
  const total = Number(count);
  if (!Number.isFinite(total) || total <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

/**
 * Return whether one error is a 404 for an invalid page or missing record.
 *
 * @param {unknown} error thrown error value
 * @returns {boolean} true when the response status is 404
 */
export function isNotFoundError(error) {
  if (!error || typeof error !== "object") {
    return false;
  }
  return /** @type {{ status?: number }} */ (error).status === 404;
}
