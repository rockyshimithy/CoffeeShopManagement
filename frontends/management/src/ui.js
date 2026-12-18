import { errorFields, errorMessage, isRetryableError } from "./api.js";
import { button, clear, el, setFieldError } from "./dom.js";

/** @type {string} */
export const APP_NAME = "Coffee Shop Management";

/**
 * Build the display summary text for one profile.
 *
 * @param {Record<string, unknown> | null | undefined} profile API profile object
 * @returns {string} name or email text with the role appended
 */
export function userSummaryText(profile) {
  if (!profile) {
    return "";
  }
  const first = typeof profile.first_name === "string" ? profile.first_name : "";
  const last = typeof profile.last_name === "string" ? profile.last_name : "";
  const email = typeof profile.email === "string" ? profile.email : "";
  const name = `${first} ${last}`.trim() || email;
  const role = typeof profile.role === "string" ? profile.role : "";
  if (role === "") {
    return name;
  }
  return `${name} (${role})`;
}

/**
 * Update a user summary element from one profile.
 *
 * @param {HTMLElement} element summary element to update
 * @param {Record<string, unknown> | null | undefined} profile API profile object
 * @returns {void}
 */
export function setUserSummary(element, profile) {
  element.textContent = userSummaryText(profile);
}

/**
 * Build the application header with app name, navigation, summary, and sign out.
 *
 * @param {{ profile: Record<string, unknown> | null, links?: Array<{ label: string, href: string }>, onSignOut?: () => void }} options header options
 * @returns {{ element: HTMLElement, nav: HTMLElement, summary: HTMLElement, signOutButton: HTMLButtonElement }} header parts
 */
export function createHeader(options) {
  const { profile, links = [], onSignOut } = options;
  const nav = el("nav", { ariaLabel: "Management" });
  for (const link of links) {
    nav.appendChild(el("a", { href: link.href, text: link.label }));
  }
  const summary = el("span", { className: "user-summary", data: { userSummary: "" } });
  setUserSummary(summary, profile);
  const signOutButton = button("Sign out", { onClick: onSignOut });
  const element = el("header", { className: "app-header" }, [
    el("h1", { text: APP_NAME }),
    nav,
    summary,
    signOutButton,
  ]);
  return { element, nav, summary, signOutButton };
}

/**
 * Create the shared alert region.
 *
 * @returns {HTMLElement} hidden alert element with role alert and data-error
 */
export function createAlert() {
  return el("div", {
    className: "alert",
    role: "alert",
    data: { error: "" },
    hidden: true,
  });
}

/**
 * Show one message as text in an alert region.
 *
 * @param {HTMLElement} region alert element
 * @param {string} message message text to show
 * @returns {void}
 */
export function showAlert(region, message) {
  region.textContent = message;
  region.hidden = message === "";
}

/**
 * Clear one alert region.
 *
 * @param {HTMLElement} region alert element
 * @returns {void}
 */
export function clearAlert(region) {
  region.textContent = "";
  region.hidden = true;
}

/**
 * Create the shared loading status element.
 *
 * @returns {HTMLElement} hidden loading element with data-loading
 */
export function createLoading() {
  return el("p", {
    className: "loading",
    data: { loading: "" },
    text: "Loading...",
    hidden: true,
  });
}

/**
 * Show or hide one loading status element.
 *
 * @param {HTMLElement} element loading element
 * @param {boolean} visible true to show
 * @returns {void}
 */
export function setLoading(element, visible) {
  element.hidden = !visible;
}

/**
 * Create the shared empty state element.
 *
 * @returns {HTMLElement} hidden empty state element with data-empty
 */
export function createEmpty() {
  return el("p", {
    className: "empty",
    data: { empty: "" },
    text: "Nothing to show.",
    hidden: true,
  });
}

/**
 * Show or hide one empty state element.
 *
 * @param {HTMLElement} element empty state element
 * @param {boolean} visible true to show
 * @returns {void}
 */
export function setEmpty(element, visible) {
  element.hidden = !visible;
}

/**
 * Create the shared pager element.
 *
 * @param {{ page: number, totalPages: number, onPrevious?: () => void, onNext?: () => void, onFirst?: () => void, invalidPage?: boolean }} options pager options
 * @returns {HTMLElement} pager element
 */
export function createPager(options) {
  const { page, totalPages, onPrevious, onNext, onFirst, invalidPage = false } = options;
  const children = [
    button("Previous", { onClick: onPrevious, disabled: page <= 1 }),
    el("span", { className: "pager-label", text: `Page ${page} of ${totalPages}` }),
    button("Next", { onClick: onNext, disabled: invalidPage || page >= totalPages }),
  ];
  if (invalidPage && onFirst) {
    children.push(button("First page", { onClick: onFirst }));
  }
  return el("div", { className: "pager" }, children);
}

/**
 * Ask for confirmation through the browser confirm dialog.
 *
 * @param {string} message confirmation text naming the record
 * @returns {boolean} true when the user confirmed
 */
export function confirmAction(message) {
  return window.confirm(message);
}

/**
 * Clear cached screen data from the mounted application roots.
 *
 * @returns {void}
 */
export function clearCachedScreenData() {
  clear(document.querySelector("main"));
  clear(document.getElementById("app"));
}

/**
 * Show one request error in the alert region as text and report its field map.
 *
 * @param {HTMLElement} region alert element
 * @param {unknown} error thrown request error
 * @returns {{ fields: Record<string, string>, retryable: boolean }} field map and whether a manual Retry control applies
 */
export function applyRequestError(region, error) {
  showAlert(region, errorMessage(error));
  return {
    fields: errorFields(error),
    retryable: isRetryableError(error),
  };
}

/**
 * Apply a 400 field map beside its fields and unclaimed messages in the alert region.
 *
 * @param {HTMLElement} region alert element
 * @param {unknown} error thrown request error
 * @param {Record<string, { error?: HTMLElement }>} fieldMap field name to field part map
 * @returns {{ retryable: boolean, fields: Record<string, string> }} retry flag and field map
 */
export function applyFormError(region, error, fieldMap = {}) {
  const fields = errorFields(error);
  const claimed = new Set();
  for (const [name, field] of Object.entries(fieldMap)) {
    const message = fields[name];
    if (message) {
      setFieldError(field, message);
      claimed.add(name);
    }
  }
  const unclaimed = Object.entries(fields)
    .filter(([name]) => !claimed.has(name) && !(name in fieldMap))
    .map(([, message]) => message)
    .join(" ");
  const detail = errorMessage(error);
  const text = [detail, unclaimed].filter((part) => part !== "").join(" ");
  showAlert(region, text);
  return { retryable: isRetryableError(error), fields };
}

/**
 * Create the manual retry control for a 5xx or network failure.
 *
 * @param {() => void} onRetry retry action
 * @returns {HTMLButtonElement} retry button
 */
export function retryButton(onRetry) {
  return button("Retry", { onClick: onRetry });
}
