import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isValidApiOrigin } from "./src/origin.js";

const INVALID_ORIGIN_DIAGNOSTIC =
  "Invalid MANAGEMENT_API_ORIGIN: expected one exact origin (http or https, one host, optional port, no path, trailing slash, query, fragment, user info, or wildcard).";
const CSP_PLACEHOLDER = "__MANAGEMENT_CSP__";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..", "..");
const srcDir = join(scriptDir, "src");
const palettePath = join(repoRoot, "design-tokens", "palette.css");

/**
 * Read the build flags from argv.
 *
 * @param {string[]} argv command line arguments after the script name
 * @returns {{ apiOrigin?: string, out?: string }} parsed options
 */
function parseArgs(argv) {
  /** @type {{ apiOrigin?: string, out?: string }} */
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--api-origin" || arg === "--out") {
      const value = argv[index + 1];
      if (value === undefined) {
        console.error(`Missing value for ${arg}.`);
        process.exit(1);
      }
      if (arg === "--api-origin") {
        options.apiOrigin = value;
      } else {
        options.out = value;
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
 * Build the meta Content Security Policy content for one API origin.
 *
 * @param {string} apiOrigin validated API origin
 * @returns {string} policy text with the nine meta-eligible directives
 */
function buildMetaCsp(apiOrigin) {
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self'",
    `connect-src ${apiOrigin}`,
    "font-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

const options = parseArgs(process.argv.slice(2));
const apiOrigin = options.apiOrigin ?? process.env.MANAGEMENT_API_ORIGIN ?? "";

if (!isValidApiOrigin(apiOrigin)) {
  console.error(INVALID_ORIGIN_DIAGNOSTIC);
  process.exit(1);
}

const sourceIndexPath = join(srcDir, "index.html");
if (!existsSync(sourceIndexPath)) {
  console.error("frontends/management/src/index.html is missing.");
  process.exit(1);
}
const sourceIndex = readFileSync(sourceIndexPath, "utf8");
if (!sourceIndex.includes(CSP_PLACEHOLDER)) {
  console.error("frontends/management/src/index.html is missing the Content Security Policy placeholder.");
  process.exit(1);
}

const outDir = options.out ? resolve(process.cwd(), options.out) : join(scriptDir, "dist");

mkdirSync(outDir, { recursive: true });
cpSync(srcDir, outDir, { recursive: true });
cpSync(palettePath, join(outDir, "palette.css"));

const configSource = `globalThis.MANAGEMENT_CONFIG = Object.freeze({\n  apiOrigin: ${JSON.stringify(apiOrigin)},\n});\n`;
writeFileSync(join(outDir, "config.js"), configSource, "utf8");

const builtIndexPath = join(outDir, "index.html");
const builtIndex = readFileSync(builtIndexPath, "utf8");
writeFileSync(
  builtIndexPath,
  builtIndex.replace(CSP_PLACEHOLDER, buildMetaCsp(apiOrigin)),
  "utf8",
);

console.log(`Built management site into ${outDir} for ${apiOrigin}`);
