import type { Messages, MessageKeys, NestedKeyOf } from 'next-intl';

/** The full key of a text, for tables that name their texts before a language is known. */
export type TextKey = MessageKeys<Messages, NestedKeyOf<Messages>>;
