'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { IMAGE_TYPES } from '@/lib/image-rules';
import { imageMarkdown } from './format-markdown';
import { uploadImage } from './upload-image';

/** Uploads a picture and hands back the Markdown for it. */
export function ImageDialog({
  onInsert,
  onClose,
}: {
  onInsert: (markdown: string) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File>();
  const [alt, setAlt] = useState('');
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string>();
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!file || isUploading) return;

    setError(undefined);
    setIsUploading(true);
    const result = await uploadImage(file);
    setIsUploading(false);

    if ('error' in result) {
      setError(result.error);
      return;
    }
    // An open modal would stop the editor from taking focus.
    dialogRef.current?.close();
    onInsert(imageMarkdown(result.url, alt, caption));
  }

  // Rendered outside the post form, since forms can't be nested.
  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="image-dialog-title"
      onClose={onClose}
      onCancel={(event) => isUploading && event.preventDefault()}
      className="m-auto w-[min(28rem,calc(100%-2.5rem))] rounded-lg border bg-background p-6 text-foreground backdrop:bg-black/50"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <h2
          id="image-dialog-title"
          className="text-xl font-semibold tracking-tighter"
        >
          Insert image
        </h2>

        <div className="flex flex-col gap-2">
          <Label htmlFor="image-file">
            Image (JPG, PNG, WebP or GIF, up to 5 MB)
          </Label>
          <Input
            id="image-file"
            type="file"
            accept={Object.keys(IMAGE_TYPES).join(',')}
            onChange={(e) => {
              setFile(e.target.files?.[0]);
              setError(undefined);
            }}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="image-alt">Alt text (describes the image)</Label>
          <Input
            id="image-alt"
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="image-caption">Caption (optional)</Label>
          <Input
            id="image-caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isUploading}
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isUploading}>
            {isUploading ? 'Uploading…' : 'Insert image'}
          </Button>
        </div>
      </form>
    </dialog>,
    document.body
  );
}
