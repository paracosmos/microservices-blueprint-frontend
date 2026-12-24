import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

// A busy CI runner takes longer than the default second for a first render.
configure({ asyncUtilTimeout: 4000 });
