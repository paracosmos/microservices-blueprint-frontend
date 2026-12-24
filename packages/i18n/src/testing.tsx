import { render, type RenderOptions } from '@testing-library/react';
import {
  createFormatter,
  createTranslator,
  NextIntlClientProvider,
} from 'next-intl';
import type { ReactElement, ReactNode } from 'react';

import { COMMON_MESSAGES } from './common';
import { DEFAULT_LOCALE, type Locale } from './locales';

type AppMessages = Record<Locale, Record<string, unknown>>;

const onError = (error: Error) => {
  throw error;
};

const messagesOf = (locale: Locale, app?: AppMessages) => ({
  ...COMMON_MESSAGES[locale],
  ...app?.[locale],
});

interface TestIntlProviderProps {
  children: ReactNode;
  locale?: Locale;
  app?: AppMessages;
}

/** Texts for tests and stories; a missing one throws. */
export const TestIntlProvider = ({
  children,
  locale = DEFAULT_LOCALE,
  app,
}: TestIntlProviderProps) => (
  <NextIntlClientProvider
    locale={locale}
    messages={messagesOf(locale, app)}
    timeZone="UTC"
    onError={onError}
  >
    {children}
  </NextIntlClientProvider>
);

interface IntlRenderOptions extends Omit<RenderOptions, 'queries'> {
  locale?: Locale;
}

/** `render` of Testing Library inside the texts of an app or of the shared packages alone. */
export const createRender =
  (app?: AppMessages) =>
  (
    ui: ReactElement,
    {
      locale,
      wrapper: Inner = ({ children }) => children,
      ...options
    }: IntlRenderOptions = {},
  ) =>
    render(ui, {
      ...options,
      wrapper: ({ children }) => (
        <TestIntlProvider locale={locale} app={app}>
          <Inner>{children}</Inner>
        </TestIntlProvider>
      ),
    });

/** `render` for a shared package. */
export const renderCommon = createRender();

/** Looks up the Korean text of a message key, for functions that answer a key. */
export const createKorean = (app?: AppMessages) =>
  createTranslator({
    locale: DEFAULT_LOCALE,
    messages: messagesOf(DEFAULT_LOCALE, app) as never,
    onError,
  }) as (key: string, values?: Record<string, string | number>) => string;

/** Stands in for `next-intl/server` in tests that render a server component. */
export const createServerIntl = (
  app?: AppMessages,
  locale: Locale = DEFAULT_LOCALE,
) => ({
  getLocale: async () => locale,
  getFormatter: async () => createFormatter({ locale, timeZone: 'UTC' }),
  getTranslations: async (namespace?: string) =>
    createTranslator({
      locale,
      messages: messagesOf(locale, app) as never,
      namespace: namespace as never,
      onError,
    }),
});
