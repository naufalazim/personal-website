import { checkImage, IMAGE_BUCKET } from '@/lib/image-rules';
import { createClient } from '@/lib/supabase/client';
import { finishImageUploadAction, startImageUploadAction } from './actions';

export async function uploadImage(
  file: File
): Promise<{ url: string } | { error: string }> {
  const problem = checkImage(file);
  if (problem) return { error: problem };

  try {
    const upload = await startImageUploadAction({
      type: file.type,
      size: file.size,
    });
    if ('error' in upload) return upload;

    const { error } = await createClient()
      .storage.from(IMAGE_BUCKET)
      .uploadToSignedUrl(upload.path, upload.token, file, {
        contentType: file.type,
      });
    if (error) return { error: `Upload failed: ${error.message}` };

    return await finishImageUploadAction(upload.path);
  } catch {
    return { error: 'Upload failed. Check your connection and try again.' };
  }
}
