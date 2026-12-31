'use client';

import {
  Bold,
  Code,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link,
  List,
  Quote,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  formatMarkdown,
  insertBlock,
  type Edit,
  type Format,
} from './format-markdown';
import { ImageDialog } from './image-dialog';

const TOOLS: { format: Format; label: string; Icon: typeof Bold }[] = [
  { format: 'bold', label: 'Bold', Icon: Bold },
  { format: 'italic', label: 'Italic', Icon: Italic },
  { format: 'h2', label: 'Heading 2', Icon: Heading2 },
  { format: 'h3', label: 'Heading 3', Icon: Heading3 },
  { format: 'link', label: 'Link', Icon: Link },
  { format: 'list', label: 'List', Icon: List },
  { format: 'quote', label: 'Quote', Icon: Quote },
  { format: 'code', label: 'Code', Icon: Code },
];

/**
 * Passed down from the page rather than imported here: Next.js only bundles the
 * client components a post uses (images, copy button) for pages that import the
 * renderer on the server.
 */
export type PreviewAction = (markdown: string) => Promise<React.ReactNode>;

export function MarkdownEditor({
  value,
  onChange,
  previewAction,
}: {
  value: string;
  onChange: (value: string) => void;
  previewAction: PreviewAction;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [preview, setPreview] = useState<React.ReactNode>();

  function apply(edit: Edit) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.focus();
    textarea.setSelectionRange(edit.start, edit.end);
    // Deprecated, but the only way to edit a textarea that keeps Undo working.
    const inserted =
      document.execCommand?.(
        edit.text ? 'insertText' : 'delete',
        false,
        edit.text
      ) ?? false;
    if (!inserted) {
      textarea.setRangeText(edit.text, edit.start, edit.end);
      onChange(textarea.value);
    }
    // After React has written the new value, which can move the caret.
    requestAnimationFrame(() =>
      textarea.setSelectionRange(edit.selectStart, edit.selectEnd)
    );
  }

  function handleFormat(format: Format) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const { selectionStart, selectionEnd } = textarea;
    apply(formatMarkdown(textarea.value, selectionStart, selectionEnd, format));
  }

  function handleInsertImage(markdown: string) {
    setIsImageOpen(false);
    const textarea = textareaRef.current;
    if (!textarea) return;
    const { selectionEnd } = textarea;
    apply(insertBlock(textarea.value, selectionEnd, selectionEnd, markdown));
  }

  async function handleTabChange(tab: string) {
    if (tab !== 'preview') return;
    setPreview('Loading preview…');
    try {
      setPreview(
        value.trim() ? await previewAction(value) : 'Nothing to preview yet.'
      );
    } catch {
      setPreview('The preview couldn’t load. Switch back to Write to retry.');
    }
  }

  return (
    <>
      <Tabs defaultValue="write" onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="write">Write</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>
        <TabsContent value="write">
          <div
            role="group"
            aria-label="Formatting"
            className="mb-2 flex flex-wrap gap-1"
          >
            {TOOLS.map(({ format, label, Icon }) => (
              <Button
                key={format}
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label={label}
                title={label}
                onClick={() => handleFormat(format)}
              >
                <Icon />
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              aria-label="Image"
              title="Image"
              onClick={() => setIsImageOpen(true)}
            >
              <ImagePlus />
            </Button>
          </div>
          <Textarea
            ref={textareaRef}
            id="content"
            name="content"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={16}
            className="font-mono text-sm"
            required
          />
        </TabsContent>
        <TabsContent value="preview">
          <div className="post-body min-h-40 rounded-md border px-4 py-3 font-serif">
            {preview}
          </div>
        </TabsContent>
      </Tabs>
      {isImageOpen && (
        <ImageDialog
          onInsert={handleInsertImage}
          onClose={() => setIsImageOpen(false)}
        />
      )}
    </>
  );
}
