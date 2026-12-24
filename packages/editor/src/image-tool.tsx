'use client';

import { ImageIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { KEYS } from 'platejs';
import { useEditorRef } from 'platejs/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@blueprint/ui/components/button';

/** Stores the picked image and resolves to the URL it is served from. */
export type UploadImage = (file: File) => Promise<string>;

/** Why a picked file is refused, as a key under `editor.uploadErrors`. */
type UploadRefusal = 'type' | 'size';

/** A refusal that the person who picked the file can act on. */
export class UploadError extends Error {
  constructor(
    readonly reason: UploadRefusal,
    readonly values?: { maxMegabytes: number },
  ) {
    super(`The picked file is refused by its ${reason}`);
    this.name = 'UploadError';
  }
}

const ACCEPT = 'image/png,image/jpeg,image/gif,image/webp';
const EXTENSION = /\.[^.]+$/;

/** Picks an image, uploads it and inserts it where the cursor was when the upload began. */
export const ImageTool = ({ uploadImage }: { uploadImage: UploadImage }) => {
  const t = useTranslations('editor');
  const editor = useEditorRef();
  const input = useRef<HTMLInputElement>(null);
  const isMounted = useRef(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const insert = async (file: File) => {
    // Tracks the cursor through edits made while the upload runs.
    const target = editor.selection
      ? editor.api.pointRef(editor.selection.focus)
      : null;
    setIsUploading(true);
    setError(null);
    let url: string | null = null;
    try {
      url = await uploadImage(file);
    } catch (cause) {
      if (isMounted.current) {
        setError(cause);
      }
    }
    const at = target?.unref() ?? undefined;
    if (!isMounted.current) return;
    setIsUploading(false);
    if (!url) return;
    editor.tf.insertNodes(
      {
        type: KEYS.img,
        url,
        caption: [{ text: file.name.replace(EXTENSION, '') }],
        children: [{ text: '' }],
      },
      at ? { at } : undefined,
    );
    editor.tf.focus();
  };

  return (
    <>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label={t('insertImage')}
        aria-disabled={isUploading}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          if (!isUploading) input.current?.click();
        }}
      >
        <ImageIcon />
      </Button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        data-testid="image-input"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void insert(file);
        }}
      />
      <span role="status" className="sr-only">
        {isUploading ? t('uploading') : ''}
      </span>
      {error ? (
        <p role="alert" className="basis-full px-1 text-sm text-destructive">
          {error instanceof UploadError
            ? t(`uploadErrors.${error.reason}`, error.values)
            : t('uploadErrors.failed')}
        </p>
      ) : null}
    </>
  );
};
