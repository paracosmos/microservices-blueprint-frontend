import en from '../messages/en/common.json';
import ko from '../messages/ko/common.json';

import type { Locale } from './locales';

/** Texts of the shared packages. */
export type CommonMessages = typeof ko;

export const COMMON_MESSAGES: Record<Locale, CommonMessages> = { ko, en };
