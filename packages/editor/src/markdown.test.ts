import { describe, expect, it } from 'vitest';

import { toStoredMarkdown } from './markdown';

describe('toStoredMarkdown', () => {
  it('treats an emptied editor as empty', () => {
    expect(toStoredMarkdown('\u200B\n')).toBe('');
  });

  it('keeps text and trims the trailing newline', () => {
    expect(toStoredMarkdown('**hi**\n')).toBe('**hi**');
  });
});
