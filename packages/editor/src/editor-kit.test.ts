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
