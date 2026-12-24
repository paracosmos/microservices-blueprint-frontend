'use client';

import { MarkdownPlugin } from '@platejs/markdown';
import { useTranslations } from 'next-intl';
import { Plate, PlateContent, usePlateEditor } from 'platejs/react';

import { cn } from '@blueprint/ui/lib/utils';

import { editorKit } from './editor-kit';
import { toStoredMarkdown } from './markdown';
import type { UploadImage } from './image-tool';
import { EditorToolbar } from './toolbar';

interface PostEditorProps {
  /** Markdown the editor starts from; later changes to it are ignored. */
  defaultValue: string;
  onChange: (markdown: string) => void;
  onBlur?: () => void;
  labelledBy?: string;
  isInvalid?: boolean;
  describedBy?: string;
  /** Turns on the image button; leave it out where uploads are not possible. */
  uploadImage?: UploadImage;
}

/** Rich-text editor whose value is Markdown, so the backend stores plain text. */
export const PostEditor = ({
  defaultValue,
  onChange,
  onBlur,
  labelledBy,
  isInvalid = false,
  describedBy,
  uploadImage,
}: PostEditorProps) => {
  const t = useTranslations('editor');
  const editor = usePlateEditor({
    plugins: editorKit,
    value: (e) => e.getApi(MarkdownPlugin).markdown.deserialize(defaultValue),
  });

  return (
    <Plate
      editor={editor}
      onValueChange={() =>
        onChange(
          toStoredMarkdown(editor.getApi(MarkdownPlugin).markdown.serialize()),
        )
      }
    >
      <div
        className={cn(
          'rounded-lg border border-input focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50',
          isInvalid && 'border-destructive ring-3 ring-destructive/20',
        )}
      >
        <EditorToolbar uploadImage={uploadImage} />
        <PlateContent
          aria-labelledby={labelledBy}
          aria-invalid={isInvalid}
          aria-describedby={describedBy}
          aria-multiline
          role="textbox"
          onBlur={onBlur}
          placeholder={t('placeholder')}
          className="min-h-48 px-3 py-2 text-base outline-none md:text-sm"
        />
      </div>
    </Plate>
  );
};
