// Build check for workspaces without a compile step: loads every given entry module
// (and therefore its whole import graph), failing on syntax or resolution errors.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const entries = process.argv.slice(2);
if (entries.length === 0) {
  console.error('Usage: node check-modules.mjs <entry> [...entries]');
  process.exit(1);
}

for (const entry of entries) {
  await import(pathToFileURL(path.resolve(process.cwd(), entry)).href);
  console.log(`ok  ${entry}`);
}
