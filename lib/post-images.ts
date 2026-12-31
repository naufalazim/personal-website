import { createClient } from '@supabase/supabase-js';
import { imageSize } from 'image-size';
import {
  checkImage,
  IMAGE_BUCKET,
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
} from '@/lib/image-rules';

const PATH = /^[0-9a-f-]{36}\.(jpg|png|webp|gif)$/;

// The bucket has no write policies, so only the service role can add files.
// Callers must check requireAdmin() first, and this must stay on the server.
function getBucket() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set.');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(IMAGE_BUCKET);
}

// The browser uploads straight to storage: Vercel rejects request bodies over
// 4.5 MB, so a 5 MB image could never pass through a server action.
export async function createImageUpload(file: { type: string; size: number }) {
  const problem = checkImage(file);
  if (problem) return { error: problem };

  const path = `${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`;
  const { data, error } = await getBucket().createSignedUploadUrl(path);
  if (error) {
    console.error('image upload: could not create link', error);
    return { error: 'The upload couldn’t start. Please try again.' };
  }
  return { path, token: data.token };
}

export async function verifyImageUpload(path: string) {
  if (!PATH.test(path)) return { error: 'Unknown image.' };

  const bucket = getBucket();
  const { data: blob, error } = await bucket.download(path);
  if (error) {
    console.error('image upload: could not read back', error);
    return { error: 'The upload didn’t finish. Please try again.' };
  }

  const problem = await checkContents(blob, path);
  if (problem) {
    const { error: removeError } = await bucket.remove([path]);
    if (removeError) console.error('image upload: cleanup', removeError);
    return { error: problem };
  }
  return { url: bucket.getPublicUrl(path).data.publicUrl };
}

/** Trusts the file's own bytes, not the name or type the browser claimed. */
export async function checkContents(blob: Blob, path: string) {
  if (blob.size > MAX_IMAGE_BYTES) return checkImage(blob);
  const extension = path.split('.').pop();
  const mismatch = 'That file isn’t a valid JPG, PNG, WebP or GIF image.';
  if (IMAGE_TYPES[blob.type] !== extension) return mismatch;
  try {
    const { type } = imageSize(new Uint8Array(await blob.arrayBuffer()));
    return type === extension ? undefined : mismatch;
  } catch {
    return mismatch;
  }
}
