import { MarkdownPlugin } from '@platejs/markdown';
import { createPlateEditor } from 'platejs/react';
import { describe, expect, it } from 'vitest';

import { editorKit } from './editor-kit';

const roundTrip = (markdown: string) => {
  const editor = createPlateEditor({ plugins: editorKit });
  const api = editor.getApi(MarkdownPlugin).markdown;
  editor.tf.setValue(api.deserialize(markdown));
  return api.serialize().trim();
};

describe('editorKit', () => {
  it.each([
    '## Heading',
    '### Subheading',
    '# Top heading',
    '#### Deep heading',
    '> Quote',
    '**bold** _italic_ ~~gone~~ `code`',
    '* one\n* two',
    '1. first\n2. second',
    '[link](https://example.com)',
    '![photo](https://cdn.example.com/a.png)',
  ])('keeps %j through a save and reload', (markdown) => {
    expect(roundTrip(markdown)).toBe(markdown);
  });

  // The spelling may change, so what the text says is compared after a second pass.
  it.each([
    [
      'a table',
      '| a | b |\n| --- | --- |\n| c | d |',
      ['| a | b |', '| c | d |'],
    ],
    ['a code block', '```ts\nconst x = 1;\n```', ['```ts\nconst x = 1;\n```']],
    ['a nested list', '* one\n  * two', ['* one\n  * two']],
    [
      'a mixed post',
      'Text with [a link](https://example.com)\n\n1. first\n2. second\n\n![photo](https://cdn.example.com/a.png)',
      [
        '[a link](https://example.com)',
        '1. first\n2. second',
        '![photo](https://cdn.example.com/a.png)',
      ],
    ],
  ])('keeps the meaning of %s when it is edited', (_name, markdown, parts) => {
    const saved = roundTrip(markdown);
    for (const part of parts) {
      expect(saved).toContain(part);
    }
    expect(roundTrip(saved)).toBe(saved);
  });

  it('drops pasted images that are not served over http(s)', () => {
    const editor = createPlateEditor({ plugins: editorKit });
    editor.tf.setValue([{ type: 'p', children: [{ text: 'x' }] }]);
    editor.tf.insertNodes({
      type: 'img',
      url: 'data:image/png;base64,AAAA',
      children: [{ text: '' }],
    });
    expect(editor.getApi(MarkdownPlugin).markdown.serialize()).not.toContain(
      'data:',
    );
  });
});
