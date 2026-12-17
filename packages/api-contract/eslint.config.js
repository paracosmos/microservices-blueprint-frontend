import { defineConfig, globalIgnores } from 'eslint/config';

import { config } from '@blueprint/config/eslint/base';

export default defineConfig([
  ...config,
  globalIgnores(['src/generated/**', 'scripts/**']),
]);
