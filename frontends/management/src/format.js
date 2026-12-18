/*
 * UTC formatting, parsing, and exact API string helpers.
 *
 * Values returned by the API are displayed as the exact strings it sent;
 * quantities, prices, and totals are never recalculated in the browser.
 */

const UTC_WALL_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const UTC_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Format one API instant in UTC for display under a UTC label.
 *
 * @param {unknown} value ISO 8601 instant text from the API
 * @returns {string} UTC ISO 8601 text, or the input text when it cannot be parsed
 */
export function formatUtcInstant(value) {
  if (typeof value !== "string" || value === "") {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toISOString();
}

/**
 * Parse a UTC wall time input into an ISO instant with a Z suffix.
 *
 * @param {string} value wall time in `YYYY-MM-DDTHH:MM` form
 * @returns {string | null} ISO 8601 instant, or null when the input shape is invalid
 */
export function parseUtcWallTime(value) {
  if (typeof value !== "string" || !UTC_WALL_TIME_PATTERN.test(value)) {
    return null;
  }
  const parsed = new Date(`${value}:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return `${value}:00Z`;
}

/**
 * Format an API instant as a UTC wall time input value.
 *
 * @param {unknown} value ISO 8601 instant text from the API
 * @returns {string} wall time in `YYYY-MM-DDTHH:MM` form, or empty text
 */
export function formatUtcWallTime(value) {
  if (typeof value !== "string" || value === "") {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toISOString().slice(0, 16);
}

/**
 * Return the inclusive UTC day bounds for one date input value.
 *
 * @param {string} dateText date in `YYYY-MM-DD` form
 * @returns {{ start: string, end: string }} day bound instants
 */
export function utcDayBounds(dateText) {
  if (typeof dateText !== "string" || !UTC_DATE_PATTERN.test(dateText)) {
    return { start: "", end: "" };
  }
  return {
    start: `${dateText}T00:00:00.000Z`,
    end: `${dateText}T23:59:59.999Z`,
  };
}

/**
 * Return Monday 00:00 UTC to the following Monday 00:00 UTC for a reference instant.
 *
 * @param {Date} [reference] instant inside the week, defaulting to now
 * @returns {{ from: string, to: string }} week window instants
 */
export function utcWeekWindow(reference = new Date()) {
  const date = reference instanceof Date ? reference : new Date(reference);
  const utcDay = date.getUTCDay();
  const daysSinceMonday = (utcDay + 6) % 7;
  const mondayUtc = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() - daysSinceMonday,
  );
  const weekMilliseconds = 7 * 24 * 60 * 60 * 1000;
  return {
    from: new Date(mondayUtc).toISOString(),
    to: new Date(mondayUtc + weekMilliseconds).toISOString(),
  };
}

/**
 * Return the current UTC date as a `YYYY-MM-DD` input value.
 *
 * @param {Date} [reference] instant to format, defaulting to now
 * @returns {string} current UTC date text
 */
export function currentUtcDate(reference = new Date()) {
  const date = reference instanceof Date ? reference : new Date(reference);
  return date.toISOString().slice(0, 10);
}

/**
 * Return an API quantity, price, total, or count string unchanged.
 *
 * @param {unknown} value API string value
 * @returns {string} exact display text with no numeric recalculation
 */
export function exactText(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}
