import { createRequestConfig } from '@blueprint/i18n/request';

export default createRequestConfig(
  async (locale) =>
    (
      (await import(`../../messages/${locale}.json`)) as {
        default: Record<string, unknown>;
      }
    ).default,
);
