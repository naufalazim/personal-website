import { describe, expect, it } from 'vitest';
import { checkImage, MAX_IMAGE_BYTES } from './image-rules';
import {
  checkContents,
  createImageUpload,
  verifyImageUpload,
} from './post-images';

const GIF = Uint8Array.from(
  atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'),
  (char) => char.charCodeAt(0)
);

describe('image checks', () => {
  it('allows the four types up to 5 MB', () => {
    for (const type of ['jpeg', 'png', 'webp', 'gif']) {
      const file = { type: `image/${type}`, size: MAX_IMAGE_BYTES };
      expect(checkImage(file)).toBeUndefined();
    }
  });

  it('refuses other types and larger files before uploading', async () => {
    for (const file of [
      { type: 'image/svg+xml', size: 10 },
      { type: 'text/html', size: 10 },
      { type: 'image/png', size: MAX_IMAGE_BYTES + 1 },
    ]) {
      expect(await createImageUpload(file)).toHaveProperty('error');
    }
  });

  it('checks the real contents, not the claimed type', async () => {
    const gif = new Blob([GIF], { type: 'image/gif' });
    const fake = new Blob(['<script></script>'], { type: 'image/gif' });
    const renamed = new Blob([GIF], { type: 'image/png' });
    expect(await checkContents(gif, 'a.gif')).toBeUndefined();
    expect(await checkContents(fake, 'a.gif')).toBeTruthy();
    expect(await checkContents(renamed, 'a.png')).toBeTruthy();
  });

  it('only verifies paths it could have created', async () => {
    expect(await verifyImageUpload('../secret.png')).toHaveProperty('error');
  });
});
