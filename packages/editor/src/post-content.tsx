'use client';

import { MarkdownPlugin } from '@platejs/markdown';
import { Plate, PlateContent, usePlateEditor } from 'platejs/react';

import { editorKit } from './editor-kit';

/** Read-only rendering of a post's Markdown; no HTML from the content reaches the page. */
export const PostContent = ({ markdown }: { markdown: string }) => {
  const editor = usePlateEditor(
    {
      plugins: editorKit,
      value: (e) => e.getApi(MarkdownPlugin).markdown.deserialize(markdown),
    },
    [markdown],
  );

  return (
    <Plate editor={editor} readOnly>
      <PlateContent readOnly data-testid="post-content" />
    </Plate>
  );
};
