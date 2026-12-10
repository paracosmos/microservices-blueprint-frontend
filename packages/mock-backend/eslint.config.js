import { config } from '@blueprint/config/eslint/base';
import { defineConfig } from 'eslint/config';
import globals from 'globals';

export default defineConfig([
  config,
  { languageOptions: { globals: globals.node } },
]);
