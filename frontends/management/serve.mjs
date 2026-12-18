import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isValidApiOrigin } from "./src/origin.js";

const INVALID_ORIGIN_DIAGNOSTIC =
  "Invalid MANAGEMENT_API_ORIGIN: expected one exact origin (http or https, one host, optional port, no path, trailing slash, query, fragment, user info, or wildcard).";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

const scriptDir = dirname(fileURLToPath(import.meta.url));

/**
 * Read the preview server flags from argv.
 *
 * @param {string[]} argv command line arguments after the script name
 * @returns {{ apiOrigin?: string, dir?: string, port?: string }} parsed options
 */
function parseArgs(argv) {
  /** @type {{ apiOrigin?: string, dir?: string, port?: string }} */
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--api-origin" || arg === "--dir" || arg === "--port") {
      const value = argv[index + 1];
      if (value === undefined) {
        console.error(`Missing value for ${arg}.`);
        process.exit(1);
      }
      if (arg === "--api-origin") {
        options.apiOrigin = value;
      } else if (arg === "--dir") {
        options.dir = value;
      } else {
        options.port = value;
      }
      index += 1;
    } else {
      console.error(`Unknown option: ${arg}.`);
      process.exit(1);
    }
  }
  return options;
}

/**
 * Build the full response Content Security Policy header.
 *
 * @param {string} apiOrigin validated API origin
 * @returns {string} policy text with the ten header directives
 */
function buildHeaderCsp(apiOrigin) {
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self'",
    `connect-src ${apiOrigin}`,
    "font-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join("; ");
}

const options = parseArgs(process.argv.slice(2));
const apiOrigin = options.apiOrigin ?? process.env.MANAGEMENT_API_ORIGIN ?? "";

if (!isValidApiOrigin(apiOrigin)) {
  console.error(INVALID_ORIGIN_DIAGNOSTIC);
  process.exit(1);
}

const portText = options.port ?? "4173";
const port = Number(portText);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`Invalid port: ${portText}.`);
  process.exit(1);
}

const rootDir = options.dir ? resolve(process.cwd(), options.dir) : join(scriptDir, "dist");
const csp = buildHeaderCsp(apiOrigin);

/**
 * Send a plain text error response with the policy header attached.
 *
 * @param {import("node:http").ServerResponse} response response to write
 * @param {number} status HTTP status code
 * @param {string} message short body text
 * @returns {void}
 */
function sendError(response, status, message) {
  response.writeHead(status, {
    "Content-Security-Policy": csp,
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": Buffer.byteLength(message),
  });
  response.end(message);
}

const server = createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    sendError(response, 405, "Method Not Allowed");
    return;
  }

  const url = new URL(request.url ?? "/", "http://localhost");
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    sendError(response, 404, "Not Found");
    return;
  }
  if (pathname === "/") {
    pathname = "/index.html";
  }
  if (pathname.includes("\0") || pathname.split("/").includes("..")) {
    sendError(response, 404, "Not Found");
    return;
  }

  const filePath = resolve(rootDir, `.${pathname}`);
  if (filePath !== rootDir && !filePath.startsWith(`${rootDir}${sep}`)) {
    sendError(response, 404, "Not Found");
    return;
  }

  try {
    const info = await stat(filePath);
    if (!info.isFile()) {
      sendError(response, 404, "Not Found");
      return;
    }
    const body = await readFile(filePath);
    const contentType = MIME_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream";
    response.writeHead(200, {
      "Content-Security-Policy": csp,
      "Content-Type": contentType,
      "Content-Length": body.length,
    });
    if (request.method === "HEAD") {
      response.end();
    } else {
      response.end(body);
    }
  } catch {
    sendError(response, 404, "Not Found");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Management preview server listening on http://127.0.0.1:${port}`);
});
