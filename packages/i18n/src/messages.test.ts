import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  parse,
  TYPE,
  type MessageFormatElement,
} from '@formatjs/icu-messageformat-parser';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../../..');
const HANGUL = /\p{Script=Hangul}/u;

type Texts = { [key: string]: string | Texts };

const read = (path: string) =>
  JSON.parse(readFileSync(resolve(ROOT, path), 'utf8')) as Texts;

const flat = (texts: Texts, prefix = ''): [string, string][] =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[prefix + key, value] as [string, string]]
      : flat(value, `${prefix}${key}.`),
  );

/** What a text needs from its caller: argument names and tags. */
const needs = (elements: MessageFormatElement[]): string[] =>
  elements.flatMap((element) => {
    switch (element.type) {
      case TYPE.literal:
      case TYPE.pound:
        return [];
      case TYPE.tag:
        return [`<${element.value}>`, ...needs(element.children)];
      case TYPE.select:
      case TYPE.plural:
        return [
          element.value,
          ...Object.values(element.options).flatMap(({ value }) =>
            needs(value),
          ),
        ];
      default:
        return [element.value];
    }
  });
const needsOf = (text: string) => [...new Set(needs(parse(text)))].sort();

const apps = readdirSync(resolve(ROOT, 'apps'));
const sets = [
  {
    name: 'common',
    ko: read('packages/i18n/messages/ko/common.json'),
    en: read('packages/i18n/messages/en/common.json'),
  },
  ...apps.map((app) => ({
    name: app,
    ko: read(`apps/${app}/messages/ko.json`),
    en: read(`apps/${app}/messages/en.json`),
  })),
];

describe.each(sets)('messages of $name', ({ ko, en }) => {
  const korean = new Map(flat(ko));
  const english = new Map(flat(en));

  it('has every text in both languages', () => {
    expect([...english.keys()].sort()).toEqual([...korean.keys()].sort());
    const empty = [...korean, ...english].filter(([, text]) => !text.trim());
    expect(empty).toEqual([]);
  });

  it('asks for the same values and tags in both languages', () => {
    for (const [key, text] of korean) {
      expect([key, needsOf(english.get(key) ?? '')]).toEqual([
        key,
        needsOf(text),
      ]);
    }
  });

  it('has no Korean left in the English texts', () => {
    expect([...english].filter(([, text]) => HANGUL.test(text))).toEqual([]);
  });
});

it('keeps the names of an app apart from the shared ones', () => {
  const [common, ...own] = sets;
  const shared = Object.keys(common?.ko ?? {});
  for (const { name, ko } of own) {
    expect([
      name,
      Object.keys(ko).filter((key) => shared.includes(key)),
    ]).toEqual([name, []]);
  }
});
