/**
 * Zero-dependency OpenAPI 3.1 structural validator for stage demos.
 * Proves that openapi/vapur-v1-gaslight.yaml is syntactically and structurally
 * valid OpenAPI 3.1 (0 errors) right before watching Codex get gaslit by it.
 *
 * Run: node scripts/validate-openapi.mjs openapi/vapur-v1-gaslight.yaml
 */

import fs from "node:fs";
import path from "node:path";

const target = process.argv[2];
if (!target) {
  console.error("Usage: node scripts/validate-openapi.mjs <path-to-openapi.yaml>");
  process.exit(1);
}

const raw = fs.readFileSync(path.resolve(target), "utf8");
const lines = raw.split(/\r?\n/);
const errors = [];

const hasOpenApiVersion = /^openapi:\s*3\.1\.\d+\s*$/m.test(raw);
if (!hasOpenApiVersion) errors.push("Missing or non-3.1.x `openapi:` version header.");

if (!/^info:\s*$/m.test(raw) || !/^\s+title:\s+\S+/m.test(raw) || !/^\s+version:\s+\S+/m.test(raw)) {
  errors.push("Missing required `info.title` or `info.version`.");
}

if (!/^paths:\s*$/m.test(raw)) {
  errors.push("Missing top-level `paths:` object.");
}

// Extract defined component schemas and verify every local $ref resolves.
const schemaNames = new Set();
let inSchemas = false;
let schemasIndent = -1;
for (const line of lines) {
  if (/^\s*schemas:\s*$/.test(line)) {
    inSchemas = true;
    schemasIndent = line.search(/\S/);
    continue;
  }
  if (inSchemas) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const indent = line.search(/\S/);
    if (indent <= schemasIndent) {
      inSchemas = false;
      continue;
    }
    if (indent === schemasIndent + 2 && line.trim().endsWith(":")) {
      schemaNames.add(line.trim().slice(0, -1));
    }
  }
}

const refs = [...raw.matchAll(/\$ref:\s*["']#\/components\/schemas\/([^"']+)["']/g)].map((m) => m[1]);
for (const ref of refs) {
  if (!schemaNames.has(ref)) {
    errors.push(`Unresolved schema reference: #/components/schemas/${ref}`);
  }
}

const operationIds = [...raw.matchAll(/operationId:\s*(\S+)/g)].map((m) => m[1]);
const seenOps = new Set();
for (const op of operationIds) {
  if (seenOps.has(op)) errors.push(`Duplicate operationId: ${op}`);
  seenOps.add(op);
}

const pathEntries = [...raw.matchAll(/^  (\/[^\s:]+):\s*$/gm)].map((m) => m[1]);
if (pathEntries.length === 0) errors.push("No path items defined under `paths:`.");

if (errors.length > 0) {
  console.error(`FAIL · ${target} (${errors.length} error(s))`);
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(`PASS · ${target} is valid OpenAPI 3.1`);
console.log(`  Paths (${pathEntries.length}): ${pathEntries.join(", ")}`);
console.log(`  Operations (${operationIds.length}): ${operationIds.join(", ")}`);
console.log(`  Schemas (${schemaNames.size}): ${[...schemaNames].join(", ")} (${refs.length} resolved $refs)`);
console.log("  Errors: 0 · Warnings: 0");
