import { z } from 'zod';

/** Checked before presigning, so a refused file never reaches the backend. */
export const FILE_MAX_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
];

/** Answer of POST /api/v1/files/presign: send the file to uploadUrl with method and every header. */
export const presignedUploadSchema = z.object({
  fileId: z.string(),
  uploadUrl: z.url(),
  method: z.literal('PUT'),
  headers: z.record(z.string(), z.string()),
  expiresIn: z.number(),
  url: z.url(),
});
export type PresignedUpload = z.infer<typeof presignedUploadSchema>;

/** Answer of the presign callback once the store holds the file. */
export const storedFileSchema = z.object({
  fileId: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  size: z.number(),
  url: z.url(),
});
export type StoredFile = z.infer<typeof storedFileSchema>;
