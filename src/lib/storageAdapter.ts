import { z } from 'zod';

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MiB

export interface StorageProviderStatus {
  configured: boolean;
  provider: 'none' | 'vercel-blob' | 's3';
  message: string;
  maxFileSizeBytes: number;
  allowedMimeTypes: readonly string[];
}

export function detectStorageStatus(
  env: Record<string, string | undefined>,
): StorageProviderStatus {
  const explicitProvider = (env.STORAGE_PROVIDER ?? '').trim().toLowerCase();

  if (
    (explicitProvider === '' || explicitProvider === 'vercel-blob') &&
    Boolean(env.BLOB_READ_WRITE_TOKEN && env.BLOB_READ_WRITE_TOKEN.trim().length > 0)
  ) {
    return {
      configured: true,
      provider: 'vercel-blob',
      message: 'Vercel Blob object storage is configured.',
      maxFileSizeBytes: MAX_IMAGE_UPLOAD_BYTES,
      allowedMimeTypes: ALLOWED_IMAGE_MIME_TYPES,
    };
  }

  if (
    (explicitProvider === '' || explicitProvider === 's3') &&
    Boolean(env.S3_BUCKET && env.S3_REGION && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY)
  ) {
    return {
      configured: true,
      provider: 's3',
      message: 'S3-compatible object storage is configured.',
      maxFileSizeBytes: MAX_IMAGE_UPLOAD_BYTES,
      allowedMimeTypes: ALLOWED_IMAGE_MIME_TYPES,
    };
  }

  return {
    configured: false,
    provider: 'none',
    message:
      'External file storage is not configured yet. Configure BLOB_READ_WRITE_TOKEN or S3 credentials in environment secrets to enable direct binary uploads.',
    maxFileSizeBytes: MAX_IMAGE_UPLOAD_BYTES,
    allowedMimeTypes: ALLOWED_IMAGE_MIME_TYPES,
  };
}

export const uploadIntentSchema = z.object({
  kind: z.enum(['avatar', 'banner']),
  filename: z
    .string()
    .trim()
    .min(1, 'Filename is required.')
    .max(120, 'Filename is too long.')
    .refine((name) => !name.includes('..') && !name.includes('/') && !name.includes('\\'), {
      message: 'Filename contains invalid path characters.',
    }),
  contentType: z.enum(ALLOWED_IMAGE_MIME_TYPES, {
    error: 'Only JPEG, PNG, and WebP images are supported.',
  }),
  sizeBytes: z
    .number()
    .int()
    .positive('File size must be greater than zero.')
    .max(MAX_IMAGE_UPLOAD_BYTES, 'Image file size must be 5 MB or less.'),
});

export type UploadIntentInput = z.infer<typeof uploadIntentSchema>;
