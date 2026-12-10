import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig } from 'eslint/config';
import globals from 'globals';

import { config as baseConfig } from './base.js';

/** React libraries that do not depend on Next.js. */
export const config = defineConfig([
  baseConfig,
  { languageOptions: { globals: { ...globals.browser } } },
  reactHooks.configs.flat.recommended,
]);
