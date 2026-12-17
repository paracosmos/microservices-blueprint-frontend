// Writes src/generated/<service>.ts from openapi/<service>.json.
import { mkdir, writeFile } from 'node:fs/promises';

import openapiTS, { astToString } from 'openapi-typescript';

import { SERVICES } from './services.mjs';

const root = new URL('../', import.meta.url);
await mkdir(new URL('src/generated/', root), { recursive: true });
for (const service of SERVICES) {
  const ast = await openapiTS(new URL(`openapi/${service}.json`, root));
  const header = `// Generated from openapi/${service}.json by scripts/generate.mjs. Do not edit.\n\n`;
  await writeFile(
    new URL(`src/generated/${service}.ts`, root),
    header + astToString(ast),
  );
}
