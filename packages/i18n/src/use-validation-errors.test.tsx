import {
  newCommentSchema,
  newPostSchema,
  newTermsSchema,
  passwordResetConfirmSchema,
  signInSchema,
  signUpSchema,
} from '@blueprint/schema';
import { expect, it } from 'vitest';
import type { z } from 'zod';

import type { Locale } from './locales';
import { renderCommon } from './testing';
import { useValidationErrors } from './use-validation-errors';

const textsOf = (messages: (string | undefined)[], locale?: Locale) => {
  let texts: (string | undefined)[] = [];
  const Probe = () => {
    const toErrors = useValidationErrors();
    texts = toErrors(...messages.map((message) => ({ message }))).map(
      (error) => error?.message,
    );
    return null;
  };
  renderCommon(<Probe />, { locale });
  return texts;
};

const refusals = (schema: z.ZodType, input: unknown) =>
  schema.safeParse(input).error?.issues.map(({ message }) => message) ?? [];

it('explains every refusal of the schemas in both languages', () => {
  const long = 'x'.repeat(60_000);
  const terms = { kind: 'TOS', required: true };
  const keys = [
    ...refusals(signInSchema, { email: 'x', password: '' }),
    ...refusals(signInSchema, { email: 'a@b.co', password: long }),
    ...refusals(signUpSchema, {
      email: 'x',
      password: 'short',
      nickname: '',
      agreedTermsIds: [],
    }),
    ...refusals(signUpSchema.shape.nickname, long),
    ...refusals(passwordResetConfirmSchema, {
      email: 'x',
      code: '?',
      newPassword: long,
    }),
    ...refusals(newPostSchema, { title: '', content: '' }),
    ...refusals(newPostSchema, { title: long, content: long }),
    ...refusals(newCommentSchema, { body: '' }),
    ...refusals(newCommentSchema, { body: long }),
    ...refusals(newTermsSchema, {
      ...terms,
      version: '',
      title: '',
      content: '',
      contentUrl: 'http://example.com',
      effectiveAt: '2000-01-01T00:00',
    }),
    ...refusals(newTermsSchema, {
      ...terms,
      version: long,
      title: long,
      content: long,
      contentUrl: long,
      effectiveAt: '',
    }),
  ];
  expect(keys.length).toBeGreaterThan(20);
  for (const text of textsOf(keys)) {
    expect(text).toMatch(/\p{Script=Hangul}/u);
    expect(text).not.toContain('입력한 내용을 확인해');
  }
  for (const text of textsOf(keys, 'en')) {
    expect(text).not.toMatch(/\p{Script=Hangul}|\{/u);
    expect(text).not.toBe('Please check what you entered.');
  }
});

it('names the limits', () => {
  expect(
    textsOf(['passwordLength', 'nicknameTooLong', 'postContentTooLong']),
  ).toEqual([
    '비밀번호는 15자 이상 128자 이하여야 합니다.',
    '닉네임은 50자 이하로 입력해 주세요.',
    '내용은 20,000자 이하로 입력해 주세요.',
  ]);
});

it('answers a message that is no key with a general one', () => {
  expect(textsOf(['Invalid input', undefined])).toEqual([
    '입력한 내용을 확인해 주세요.',
    '입력한 내용을 확인해 주세요.',
  ]);
});
