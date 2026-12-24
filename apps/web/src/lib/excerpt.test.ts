import { describe, expect, it } from 'vitest';

import { excerpt } from './excerpt';

describe('excerpt', () => {
  it.each([
    ['blocks', '# Title\n\nOne\n\n- a\n- b\n\n> quote', 'Title One a b quote'],
    ['a backslash break', 'one\\\ntwo', 'one two'],
    ['a two-space break', 'one  \ntwo', 'one two'],
    ['a break tag', 'one<br />two', 'one two'],
    ['marks', '**bold** _it_ ~~gone~~ <u>under</u>', 'bold it gone under'],
    ['links', '[docs](https://example.com/a)', 'docs'],
    ['code', '`x = 1`\n\n```ts\nlet y;\n```', 'x = 1 let y;'],
    ['HTML blocks', '<div>one</div>\n\n<br />\ntwo', 'one two'],
    ['notes', 'one[^1]\n\n[^1]: two\n\n    three', 'one two three'],
    ['tables', '| a | b |\n| - | - |\n| c | d |', 'a b c d'],
  ])('keeps the words of %s', (_name, markdown, text) => {
    expect(excerpt(markdown)).toBe(text);
  });

  it('leaves no tag behind in broken HTML', () => {
    expect(excerpt('<div>a<scr<script>b</script>ipt></div>')).toBe('ascrbipt>');
  });

  it('is empty without words', () => {
    expect(excerpt('')).toBe('');
    expect(excerpt('![photo](https://example.com/a.png)')).toBe('');
  });

  it('cuts at 160 characters without splitting one', () => {
    expect(excerpt('가'.repeat(160))).toBe('가'.repeat(160));
    expect(excerpt('😀'.repeat(161))).toBe(`${'😀'.repeat(159)}…`);
  });

  it('reads only the start of a text that is slow or deep to parse', () => {
    const started = performance.now();
    expect(excerpt('*a_ '.repeat(5000))).toMatch(/…$/);
    expect(performance.now() - started).toBeLessThan(500);
    expect(excerpt('> '.repeat(10_000))).toBe('');
  });
});
