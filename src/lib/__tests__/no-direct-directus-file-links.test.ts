// Run: npm test  (or: node --import ./scripts/node-test-hooks.mjs --test src/lib/__tests__/no-direct-directus-file-links.test.ts)
// Browser code must not link straight to Directus files (<Directus address>/assets/<id>): a browser sends no Directus
// token, so such a link works only while Directus lets anyone read files. Pages use fileLink() (src/lib/file-link.ts),
// which goes through the website's /api/assets route instead.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// A Directus address followed by /assets/, as browser code builds it today.
const DIRECT_LINK = /(NEXT_PUBLIC_API_BASE_URL|NEXT_PUBLIC_DIRECTUS_URL|DIRECTUS_URL|directusUrl|assetBase|baseUrl|BASE_URL)[^\n]{0,30}\}?\/assets\//;

// Browser files still linking directly. Empty here: every page in this repository uses fileLink().
const NOT_MOVED_YET = new Set<string>([]);

function browserFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "__tests__" && entry.name !== "node_modules") found.push(...browserFiles(full));
    } else if (/\.(tsx?|jsx?)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
      // The directive may follow a byte-order mark or a leading comment line.
      const head = readFileSync(full, "utf8").split("\n").slice(0, 5).join("\n");
      if (/^\s*["']use client["'];?\s*$/m.test(head)) found.push(full);
    }
  }
  return found;
}

const offenders = browserFiles(SRC)
  .filter((file) => DIRECT_LINK.test(readFileSync(file, "utf8")))
  .map((file) => path.relative(SRC, file).split(path.sep).join("/"));

test("no browser file links straight to Directus files, apart from the ones not moved yet", () => {
  const unexpected = offenders.filter((file) => !NOT_MOVED_YET.has(file));
  assert.deepEqual(unexpected, [], `use fileLink() from "@/lib/file-link" instead in:\n  ${unexpected.join("\n  ")}`);
});

test("the not-moved-yet list holds only files that still need moving", () => {
  const done = [...NOT_MOVED_YET].filter((file) => !offenders.includes(file));
  assert.deepEqual(done, [], `these no longer link directly; remove them from NOT_MOVED_YET:\n  ${done.join("\n  ")}`);
});
