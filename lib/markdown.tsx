import type { Element, ElementContent, Root } from 'hast';
import { toString } from 'hast-util-to-string';
import Image from 'next/image';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import {
  MarkdownAsync,
  type Components,
  type ExtraProps,
} from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { visit } from 'unist-util-visit';
import { slugify } from '@/app/blog/utils';
import { CopyButton } from '@/components/blog/copy-button';
import { getImageDimensions } from '@/lib/image-dimensions';
import { cn } from '@/lib/utils';

export type Heading = { id: string; text: string; level: number };

// Blocks sit at text width unless their content needs the extra room.
const WIDE_CODE_CHARS = 74;
const WIDE_TABLE_COLUMNS = 5;
const WIDE_IMAGE_PX = 1200;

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

const isImage = (node: ElementContent): node is Element =>
  node.type === 'element' && node.tagName === 'img';

/**
 * Turns paragraphs holding only images into figures, captioned by the image
 * title: `![alt](src "caption")`. Also records each image's intrinsic size.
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
      if (node.tagName !== 'p' || !parent || index === undefined) return;
      const content = node.children.filter(
        (child) => !(child.type === 'text' && !child.value.trim())
      );
      if (!content.length || !content.every(isImage)) return;

      const figures = content.filter(isImage).map((image): Element => {
        const { title, width, height } = image.properties;
        delete image.properties.title;
        const wide =
          Number(width) >= WIDE_IMAGE_PX && Number(width) > Number(height);
        return {
          type: 'element',
          tagName: 'figure',
          properties: wide ? { className: ['post-wide'] } : {},
          children: title
            ? [
                image,
                {
                  type: 'element',
                  tagName: 'figcaption',
                  properties: {},
                  children: [{ type: 'text', value: String(title) }],
                },
              ]
            : [image],
        };
      });
      parent.children.splice(index, 1, ...figures);
      return index + figures.length;
    });
  };
}

function PostLink({
  node,
  href = '',
  ...props
}: ComponentProps<'a'> & ExtraProps) {
  void node; // react-markdown passes it; it must not reach the DOM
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
  return (
    <Image
      src={src}
      alt={alt}
      title={title}
      width={Number(width)}
      height={Number(height)}
      sizes="(min-width: 940px) 900px, calc(100vw - 40px)"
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
    remarkPlugins: [remarkGfm],
    rehypePlugins: [[rehypeHeadings, headings], rehypeHighlight, rehypeFigures],
    components,
  });
  return { body, headings };
}
