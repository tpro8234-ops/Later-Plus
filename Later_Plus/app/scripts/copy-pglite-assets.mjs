#!/usr/bin/env node
/**
 * Post-build step: nitro's bundler inlines `@electric-sql/pglite` into
 * `.output/server/_libs/electric-sql__pglite.mjs` but does not trace its
 * runtime binary assets (pglite.wasm / pglite.data / initdb.wasm), which the
 * embedded Postgres fallback loads relative to that bundle at runtime.
 * Copy them next to the bundle so a self-hosted `.output` actually boots.
 */
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pgliteDist = join(root, "node_modules", "@electric-sql", "pglite", "dist");
const targets = [
  join(root, ".output", "server", "_libs"),
  join(root, ".vercel", "output", "functions", "__server.func", "_libs"),
];
const assets = ["pglite.wasm", "pglite.data", "initdb.wasm"];

let copied = 0;
for (const target of targets) {
  if (!existsSync(target)) continue;
  mkdirSync(target, { recursive: true });
  for (const asset of assets) {
    const from = join(pgliteDist, asset);
    if (!existsSync(from)) {
      console.error(`[pglite-assets] missing ${from}`);
      process.exitCode = 1;
      continue;
    }
    copyFileSync(from, join(target, asset));
    copied += 1;
  }
}
console.log(`[pglite-assets] copied ${copied} asset(s)`);
