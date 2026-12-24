'use client';

import * as limits from '@blueprint/schema';
import { useTranslations } from 'next-intl';

/** Limits named by the validation texts. */
const LIMITS = {
  passwordMin: limits.PASSWORD_MIN_LENGTH,
  passwordMax: limits.PASSWORD_MAX_LENGTH,
  nicknameMax: limits.NICKNAME_MAX_LENGTH,
  postTitleMax: limits.POST_TITLE_MAX,
  postContentMax: limits.POST_CONTENT_MAX,
  commentMax: limits.COMMENT_MAX,
  termsVersionMax: limits.TERMS_VERSION_MAX,
  termsTitleMax: limits.TERMS_TITLE_MAX,
  termsContentMax: limits.TERMS_CONTENT_MAX,
  termsUrlMax: limits.TERMS_URL_MAX,
};

interface FormError {
  message?: string;
}

/** Turns the keys that the schemas give as messages into texts for `FieldError`. */
export const useValidationErrors = () => {
  const t = useTranslations('validation');
  return (...errors: (FormError | undefined)[]) =>
    errors.map((error) => {
      if (!error) {
        return undefined;
      }
      const key = error.message as Parameters<typeof t.has>[0] | undefined;
      return {
        message: key && t.has(key) ? t(key, LIMITS) : t('invalid'),
      };
    });
};
