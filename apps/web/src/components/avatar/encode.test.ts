import { describe, expect, it, vi } from 'vitest';

import { encodePhoto, PHOTO_MAX_BYTES } from './encode';

type Encoder = (type: string, quality: number) => Blob | null;

const canvasOf = (encode: Encoder) => {
  const asked = vi.fn(encode);
  const canvas = {
    toBlob: (done: BlobCallback, type = '', quality = 0) =>
      done(asked(type, quality)),
  } as HTMLCanvasElement;
  return { asked, canvas };
};

const file = (type: string, size = 10) =>
  new Blob([new Uint8Array(size)], { type });

describe('writing a photo', () => {
  it('prefers WebP', async () => {
    const { canvas, asked } = canvasOf((type) => file(type));
    expect((await encodePhoto(canvas)).type).toBe('image/webp');
    expect(asked).toHaveBeenCalledOnce();
  });

  it('writes JPEG where the browser has no WebP', async () => {
    const { canvas } = canvasOf((type) =>
      file(type === 'image/webp' ? 'image/png' : type),
    );
    expect((await encodePhoto(canvas)).type).toBe('image/jpeg');
  });

  it('lowers the quality until the photo fits', async () => {
    const { canvas, asked } = canvasOf((type, quality) =>
      file(type, quality > 0.6 ? PHOTO_MAX_BYTES + 1 : PHOTO_MAX_BYTES),
    );
    expect((await encodePhoto(canvas)).size).toBe(PHOTO_MAX_BYTES);
    expect(asked).toHaveBeenLastCalledWith('image/webp', 0.5);
  });

  it('fails when the browser writes nothing', async () => {
    const { canvas } = canvasOf(() => null);
    await expect(encodePhoto(canvas)).rejects.toThrow();
  });
});
