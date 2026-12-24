/** The largest photo the backend takes, in bytes. */
export const PHOTO_MAX_BYTES = 512 * 1024;

/** WebP is smaller; a browser that cannot write it (Safari) answers with another type. */
const TYPES = ['image/webp', 'image/jpeg'];
const QUALITIES = [0.85, 0.7, 0.5];

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** The picture on `canvas` as a compressed file within the backend's limit. */
export const encodePhoto = async (canvas: HTMLCanvasElement): Promise<Blob> => {
  for (const type of TYPES) {
    for (const quality of QUALITIES) {
      const photo = await toBlob(canvas, type, quality);
      if (photo?.type !== type) {
        break;
      }
      if (photo.size <= PHOTO_MAX_BYTES) {
        return photo;
      }
    }
  }
  throw new Error('the browser could not write the photo');
};
