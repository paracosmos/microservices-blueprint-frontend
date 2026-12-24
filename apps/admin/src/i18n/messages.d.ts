import type { CommonMessages } from '@blueprint/i18n/common';
import type { Locale } from '@blueprint/i18n/locales';

import type messages from '../../messages/ko.json';

declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: CommonMessages & typeof messages;
  }
}
