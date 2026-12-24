import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../../..');
const HANGUL = /\p{Script=Hangul}/u;

/** Files that hold Korean on purpose: the policies, the operator and the language names. */
const KOREAN = [
  /^apps\/web\/src\/content\/\w+\.ko\.tsx$/,
  /^apps\/web\/src\/lib\/legal\.ts$/,
  /^packages\/i18n\/src\/locales\.ts$/,
];

it('keeps the texts of the screens in the message files', () => {
  const sources = globSync('{apps,packages}/*/src/**/*.{ts,tsx}', {
    cwd: ROOT,
  }).filter((path) => !/\.(test|stories)\.tsx?$/.test(path));
  expect(sources.length).toBeGreaterThan(100);
  expect(
    sources.filter(
      (path) =>
        !KOREAN.some((allowed) => allowed.test(path)) &&
        HANGUL.test(readFileSync(resolve(ROOT, path), 'utf8')),
    ),
  ).toEqual([]);
});
