import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

const root = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(root, "src");
const distDir = path.join(root, "dist");
const BUDGET_BYTES = 256000;

/**
 * Report the raw and gzipped size of one built file.
 * @param {string} file The absolute file path.
 * @returns {Promise<{raw: number, gzipped: number}>} The two sizes in bytes.
 */
async function measure(file) {
  const bytes = await readFile(file);
  return { raw: bytes.length, gzipped: gzipSync(bytes).length };
}

/**
 * Build the scene into dist/, copy the three unbundled files, and report the
 * transfer size.
 * @returns {Promise<void>}
 */
async function main() {
  await mkdir(distDir, { recursive: true });

  await build({
    entryPoints: [path.join(srcDir, "main.js")],
    outfile: path.join(distDir, "app.js"),
    bundle: true,
    format: "iife",
    target: "es2022",
    minify: true,
    sourcemap: false,
    logLevel: "warning",
  });

  for (const name of ["index.html", "styles.css", "config.js"]) {
    await copyFile(path.join(srcDir, name), path.join(distDir, name));
  }

  const app = await measure(path.join(distDir, "app.js"));
  const config = await measure(path.join(distDir, "config.js"));
  const combined = app.gzipped + config.gzipped;

  console.log(`app.js     raw ${app.raw} bytes, gzipped ${app.gzipped} bytes`);
  console.log(`config.js  raw ${config.raw} bytes, gzipped ${config.gzipped} bytes`);
  console.log(`combined gzipped ${combined} bytes of ${BUDGET_BYTES} allowed`);

  if (process.argv.includes("--enforce-budget") && combined >= BUDGET_BYTES) {
    console.error(`Budget failed: ${combined} bytes is at or over ${BUDGET_BYTES}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
