import {
  createKorean,
  createRender,
  createServerIntl,
} from '@blueprint/i18n/testing';

import en from '../messages/en.json';
import ko from '../messages/ko.json';

export const messages = { ko, en };

/** `render` with the texts of this app, Korean unless `locale` says otherwise. */
export const render = createRender(messages);

/** The Korean text of a message key. */
export const korean = createKorean(messages);

/** Stands in for `next-intl/server`. */
export const serverIntl = createServerIntl(messages);
