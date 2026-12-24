import { TestIntlProvider } from '@blueprint/i18n/testing';
import type { Preview } from '@storybook/react-vite';

import '../src/styles/globals.css';

const preview: Preview = {
  decorators: [
    (Story) => (
      <TestIntlProvider>
        <Story />
      </TestIntlProvider>
    ),
  ],
  parameters: {
    layout: 'centered',
  },
};

export default preview;
