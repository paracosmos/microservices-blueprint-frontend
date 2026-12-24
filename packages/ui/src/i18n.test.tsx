import { renderCommon } from '@blueprint/i18n/testing';
import { useTranslations } from 'next-intl';
import { expect, it, vi } from 'vitest';

it('refuses a key that has no text', () => {
  const Probe = () => {
    const t = useTranslations('list');
    // @ts-expect-error -- not in messages/ko/common.json
    return t('missing');
  };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  expect(() => renderCommon(<Probe />)).toThrow('MISSING_MESSAGE');
});
