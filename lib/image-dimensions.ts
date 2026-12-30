import { imageSize } from 'image-size';
import { baseUrl } from '@/lib/site';

// Dimensions live in the file header; this is enough for any normal photo.
const HEADER_BYTES = 256 * 1024;

/**
 * Whether next/image may optimise this source. Mirrors
 * `images.remotePatterns` in next.config.ts, plus files in /public.
 */
function isOptimizable(src: string) {
  if (src.startsWith('/') && !src.startsWith('//')) return true;
  try {
    const url = new URL(src);
    return url.protocol === 'https:' && url.hostname.endsWith('.supabase.co');
  } catch {
    return false;
  }
}

/**
 * Intrinsic size of a post image, so next/image can reserve its space.
 * Returns undefined when it can't be known; callers fall back to a plain img.
 */
export async function getImageDimensions(src: string) {
  if (!isOptimizable(src)) return undefined;
  try {
    const response = await fetch(new URL(src, baseUrl), {
      headers: { Range: `bytes=0-${HEADER_BYTES - 1}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return undefined;

    const { width, height, orientation, type } = imageSize(
      new Uint8Array(await response.arrayBuffer())
    );
    // next/image refuses to optimise SVG by default.
    if (!width || !height || type === 'svg') return undefined;
    // EXIF orientations 5-8 are rotated a quarter turn when displayed.
    return orientation && orientation >= 5
      ? { width: height, height: width }
      : { width, height };
  } catch {
    return undefined;
  }
}
