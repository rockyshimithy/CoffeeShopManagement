/**
 * Validate one exact API origin for build, preview, and runtime use.
 *
 * Accepts only scheme http or https, one host, and an optional port. Rejects
 * a path, trailing slash, query, fragment, user info, wildcard, or whitespace.
 *
 * @param {unknown} value candidate origin text
 * @returns {boolean} true when the value is one exact http or https origin
 */
export function isValidApiOrigin(value) {
  if (typeof value !== "string") {
    return false;
  }
  if (!/^https?:\/\/[^/?#@*\\\s]+$/.test(value)) {
    return false;
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }
  if (parsed.username !== "" || parsed.password !== "") {
    return false;
  }
  if (parsed.hostname === "") {
    return false;
  }
  if (parsed.pathname !== "/" || parsed.search !== "" || parsed.hash !== "") {
    return false;
  }
  if (parsed.port !== "") {
    const port = Number(parsed.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return false;
    }
  }
  return true;
}
