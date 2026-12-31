/** Shared by the browser (early feedback) and the server (enforcement). */
export const IMAGE_BUCKET = 'post-covers';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export function checkImage({ type, size }: { type: string; size: number }) {
  if (!Object.hasOwn(IMAGE_TYPES, type)) {
    return 'Use a JPG, PNG, WebP or GIF image.';
  }
  if (!(size > 0)) return 'That file is empty.';
  if (size > MAX_IMAGE_BYTES) return 'Images can be up to 5 MB.';
}
