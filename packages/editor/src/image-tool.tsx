'use client';

import { ImageIcon } from 'lucide-react';
import { KEYS } from 'platejs';
import { useEditorRef } from 'platejs/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@blueprint/ui/components/button';

/** Stores the picked image and resolves to the URL it is served from. */
export type UploadImage = (file: File) => Promise<string>;

/** A refusal whose message is written for the person who picked the file. */
export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadError';
  }
}

const ACCEPT = 'image/png,image/jpeg,image/gif,image/webp';
const FALLBACK_ERROR = 'Could not upload the image. Try again.';
const EXTENSION = /\.[^.]+$/;

/** Picks an image, uploads it and inserts it where the cursor was when the upload began. */
export const ImageTool = ({ uploadImage }: { uploadImage: UploadImage }) => {
  const editor = useEditorRef();
  const input = useRef<HTMLInputElement>(null);
  const isMounted = useRef(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        setError(cause instanceof UploadError ? cause.message : FALLBACK_ERROR);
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
        aria-label="Insert image"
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
        {isUploading ? 'Uploading image' : ''}
      </span>
      {error ? (
        <p role="alert" className="basis-full px-1 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </>
  );
};
