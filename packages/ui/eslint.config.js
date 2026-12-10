import { config } from '@blueprint/config/eslint/react';
import storybook from 'eslint-plugin-storybook';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  config,
  storybook.configs['flat/recommended'],
  globalIgnores(['!.storybook']),
]);
