import type { CommonMessages } from './common';
import type { Locale } from './locales';

declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: CommonMessages;
  }
}
