// Copies the backend's committed OpenAPI documents at one commit into openapi/,
// records the commit in openapi/SOURCE, and regenerates the types.
//
//   pnpm --filter @blueprint/api-contract sync <commit sha>
import { writeFile } from 'node:fs/promises';

import { REPOSITORY, SERVICES } from './services.mjs';

const sha = process.argv[2];
if (!/^[0-9a-f]{40}$/.test(sha ?? '')) {
  console.error('usage: sync <full 40-character commit sha of the backend>');
  process.exit(2);
}
const root = new URL('../', import.meta.url);
for (const service of SERVICES) {
  const url = `https://raw.githubusercontent.com/${REPOSITORY}/${sha}/openapi/${service}.json`;
  const response = await fetch(url);
  if (!response.ok) {
    console.error(`${url} answered ${response.status}`);
    process.exit(1);
  }
  const text = await response.text();
  JSON.parse(text);
  await writeFile(new URL(`openapi/${service}.json`, root), text);
}
await writeFile(
  new URL('openapi/SOURCE', root),
  `https://github.com/${REPOSITORY}/tree/${sha}/openapi\n`,
);
await import('./generate.mjs');
