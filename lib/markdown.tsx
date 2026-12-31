import type { Element, ElementContent, Root } from 'hast';
import { toString } from 'hast-util-to-string';
import Image from 'next/image';
import Link from 'next/link';
import type { ComponentProps, CSSProperties } from 'react';
import {
  MarkdownAsync,
  type Components,
  type ExtraProps,
} from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import { SKIP, visit } from 'unist-util-visit';
import { slugify } from '@/app/blog/utils';
import { CopyButton } from '@/components/blog/copy-button';
import { getImageDimensions } from '@/lib/image-dimensions';
import {
  postSchema,
  remarkLiteralGenerics,
  remarkSingleBreaks,
} from '@/lib/markdown-sanitize';
import { cn } from '@/lib/utils';

export type Heading = { id: string; text: string; level: number };

// Blocks sit at text width unless their content needs the extra room.
const WIDE_CODE_CHARS = 74;
const WIDE_TABLE_COLUMNS = 5;

// Image limits, matching `--column` and `--image-max-height` in the CSS.
const COLUMN_PX = 680;
const IMAGE_MAX_HEIGHT = { mobile: 360, desktop: 480 };
// Anything taller than a line or two of text can't sit within a sentence.
const INLINE_IMAGE_PX = 64;

/** Gives headings unique ids and permalinks, and collects H2-H4 for the TOC. */
function rehypeHeadings(headings: Heading[]) {
  return (tree: Root) => {
    const used = new Map<string, number>();

    visit(tree, 'element', (node) => {
      // Headings that already have an id are generated (the footnotes label).
      if (!/^h[1-6]$/.test(node.tagName) || node.properties.id) return;
      // The post title is the page's only h1.
      if (node.tagName === 'h1') node.tagName = 'h2';

      const text = toString(node).trim();
      const base = slugify(text) || 'section';
      let count = used.get(base) ?? 0;
      let id = count ? `${base}-${count}` : base;
      while (count && used.has(id)) id = `${base}-${++count}`;
      used.set(base, count + 1);
      if (id !== base) used.set(id, 1);

      node.properties.id = id;
      node.children.push({
        type: 'element',
        tagName: 'a',
        properties: {
          href: `#${id}`,
          className: ['heading-anchor'],
          ariaLabel: `Link to section: ${text}`,
        },
        children: [{ type: 'text', value: '#' }],
      });

      const level = Number(node.tagName[1]);
      if (level <= 4) headings.push({ id, text, level });
    });
  };
}

const isImage = (node: ElementContent): node is Element & { tagName: 'img' } =>
  node.type === 'element' && node.tagName === 'img';

const isBlank = (node: ElementContent) =>
  node.type === 'text' && !node.value.trim();

const isBreak = (node: ElementContent) =>
  node.type === 'element' && node.tagName === 'br';

/** The image in `node`, which may be wrapped in a link. */
function getImage(node: ElementContent): Element | undefined {
  if (isImage(node)) return node;
  if (node.type !== 'element' || node.tagName !== 'a') return undefined;
  const content = node.children.filter((child) => !isBlank(child));
  return content.length === 1 && isImage(content[0]) ? content[0] : undefined;
}

/** Wraps an image in a figure, using its title as the caption. */
function toFigure(node: Element): Element {
  const image = getImage(node) ?? node;
  const { title } = image.properties;
  delete image.properties.title;
  const children: Element[] = [node];
  if (title) {
    children.push({
      type: 'element',
      tagName: 'figcaption',
      properties: {},
      children: [{ type: 'text', value: String(title) }],
    });
  }
  return { type: 'element', tagName: 'figure', properties: {}, children };
}

/**
 * Splits a paragraph around its images, so one typed right above or below a
 * line of text still gets its own space. Small images within a sentence stay.
 */
function splitParagraph(paragraph: Element): Element[] {
  const { children } = paragraph;
  const isLineEdge = (node?: ElementContent) => !node || isBreak(node);
  const visible = children.filter((child) => !isBlank(child));
  const blocks: Element[] = [];
  let text: ElementContent[] = [];

  const flushText = () => {
    while (text.length && (isBreak(text[0]) || isBlank(text[0]))) text.shift();
    while (text.length && (isBreak(text.at(-1)!) || isBlank(text.at(-1)!))) {
      text.pop();
    }
    if (text.length) blocks.push({ ...paragraph, children: text });
    text = [];
  };

  for (const child of children) {
    const image = getImage(child);
    const at = visible.indexOf(child);
    const standsAlone =
      visible.every((node) => isBreak(node) || getImage(node)) ||
      (isLineEdge(visible[at - 1]) && isLineEdge(visible[at + 1]));
    if (
      image &&
      (standsAlone || Number(image.properties.height) > INLINE_IMAGE_PX)
    ) {
      flushText();
      blocks.push(toFigure(child as Element));
    } else {
      text.push(child);
    }
  }
  flushText();
  return blocks;
}

/**
 * Turns standalone images into figures, captioned by the image title:
 * `![alt](src "caption")`. Also records each image's intrinsic size.
 */
function rehypeFigures() {
  return async (tree: Root) => {
    const images: Element[] = [];
    visit(tree, 'element', (node) => {
      if (isImage(node)) images.push(node);
    });
    await Promise.all(
      images.map(async (image) => {
        const size = await getImageDimensions(String(image.properties.src));
        if (size) Object.assign(image.properties, size);
      })
    );

    visit(tree, 'element', (node, index, parent) => {
      if (!parent || index === undefined) return;

      if (node.tagName === 'figure') return SKIP;
      if (parent.type === 'root' && getImage(node)) {
        parent.children[index] = toFigure(node);
        return SKIP;
      }
      if (node.tagName !== 'p' || !node.children.some(getImage)) return;

      const blocks = splitParagraph(node);
      parent.children.splice(index, 1, ...blocks);
      return index + blocks.length;
    });
  };
}

function PostLink({
  node,
  href = '',
  ...props
}: ComponentProps<'a'> & ExtraProps) {
  void node; // react-markdown passes it; it must not reach the DOM
  // The sanitizer removed an unsafe address, so leave just the text.
  if (!href) return <>{props.children}</>;
  if (href.startsWith('#')) return <a href={href} {...props} />;
  if (href.startsWith('/')) return <Link href={href} {...props} />;
  if (href.startsWith('mailto:')) return <a href={href} {...props} />;
  return <a href={href} target="_blank" rel="noopener noreferrer" {...props} />;
}

function PostImage({
  src,
  alt = '',
  width,
  height,
  title,
}: ComponentProps<'img'> & ExtraProps) {
  if (typeof src !== 'string') return null;
  if (!width || !height) {
    // Unknown size or a host next/image isn't configured for.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} title={title} loading="lazy" />;
  }
  const naturalWidth = Number(width);
  const ratio = naturalWidth / Number(height);
  const fit = (maxHeight: number) =>
    Math.round(Math.min(naturalWidth, COLUMN_PX, maxHeight * ratio));
  const { mobile, desktop } = IMAGE_MAX_HEIGHT;

  return (
    <Image
      src={src}
      alt={alt}
      title={title}
      width={naturalWidth}
      height={Number(height)}
      sizes={`(min-width: 768px) ${fit(desktop)}px, min(100vw - 40px, ${fit(mobile)}px)`}
      // The CSS sizes the image from these, so its space is reserved before it
      // loads.
      style={
        {
          '--image-width': `${naturalWidth}px`,
          '--image-ratio': ratio,
        } as CSSProperties
      }
    />
  );
}

function CodeBlock({ node, children }: ComponentProps<'pre'> & ExtraProps) {
  const code = node?.children.find(
    (child): child is Element => child.type === 'element'
  );
  const classes = code?.properties.className;
  const language = Array.isArray(classes)
    ? classes
        .map(String)
        .find((name) => name.startsWith('language-'))
        ?.replace('language-', '')
    : undefined;
  const wide =
    code &&
    toString(code)
      .split('\n')
      .some((line) => line.length > WIDE_CODE_CHARS);

  return (
    <div className={cn('code-block', wide && 'post-wide')}>
      <div className="code-block-bar">
        <span>{language}</span>
        <CopyButton />
      </div>
      <pre tabIndex={0}>{children}</pre>
    </div>
  );
}

function PostTable({ node, children }: ComponentProps<'table'> & ExtraProps) {
  let columns = 0;
  if (node) {
    visit(node, 'element', (child) => {
      if (child.tagName === 'th') columns++;
    });
  }
  return (
    <div
      className={cn(
        'table-scroll',
        columns >= WIDE_TABLE_COLUMNS && 'post-wide'
      )}
      role="region"
      aria-label="Table"
      tabIndex={0}
    >
      <table>{children}</table>
    </div>
  );
}

// Only GFM task lists produce inputs.
function TaskCheckbox({ checked }: ComponentProps<'input'> & ExtraProps) {
  return (
    <input
      type="checkbox"
      checked={checked}
      disabled
      aria-label={checked ? 'Done' : 'Not done'}
    />
  );
}

const components: Components = {
  a: PostLink,
  img: PostImage,
  input: TaskCheckbox,
  pre: CodeBlock,
  table: PostTable,
};

export async function renderMarkdown(source: string) {
  const headings: Heading[] = [];
  const body = await MarkdownAsync({
    children: source,
    remarkPlugins: [
      remarkGfm,
      remarkBreaks,
      remarkSingleBreaks,
      remarkLiteralGenerics,
    ],
    rehypePlugins: [
      // Parse the HTML in the post, then drop everything not on the allowlist.
      // Later steps only ever see clean content.
      rehypeRaw,
      [rehypeSanitize, postSchema],
      [rehypeHeadings, headings],
      rehypeHighlight,
      rehypeFigures,
    ],
    components,
  });
  return { body, headings };
}
