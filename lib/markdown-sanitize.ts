import type { Options as Schema } from 'rehype-sanitize';
import { SKIP, visit } from 'unist-util-visit';

const tagNames = [
  // Formatting authors can write as Markdown or HTML. h1 becomes h2 later.
  ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'blockquote'],
  ...['b', 'strong', 'i', 'em', 'u', 'del', 'a', 'ul', 'ol', 'li'],
  ...['code', 'pre', 'img', 'figure', 'figcaption'],
  // Only produced by Markdown tables, task lists and footnotes.
  ...['table', 'thead', 'tbody', 'tr', 'th', 'td', 'input', 'sup', 'section'],
];

// Removed together with everything inside them.
const strip = [
  ...['script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript'],
  ...['svg', 'math', 'form', 'select', 'textarea', 'title'],
];

const footnoteId: [string, RegExp] = ['id', /^user-content-fn(ref)?-/];

/** Strict allowlist: anything not named here is dropped from the post. */
export const postSchema: Schema = {
  tagNames,
  strip,
  attributes: {
    a: [
      'href',
      'title',
      footnoteId,
      'dataFootnoteRef',
      'dataFootnoteBackref',
      'ariaDescribedBy',
      'ariaLabel',
      ['className', 'data-footnote-backref'],
    ],
    code: [['className', /^language-[\w+#-]+$/]],
    h2: [
      ['id', 'footnote-label'],
      ['className', 'sr-only'],
    ],
    img: ['src', 'alt', 'title'],
    input: [['type', 'checkbox'], ['disabled', true], 'checked'],
    li: [footnoteId, ['className', 'task-list-item']],
    ol: ['start', ['className', 'contains-task-list']],
    section: ['dataFootnotes', ['className', 'footnotes']],
    td: [['align', 'left', 'center', 'right']],
    th: [['align', 'left', 'center', 'right']],
    ul: [['className', 'contains-task-list']],
  },
  required: { input: { type: 'checkbox', disabled: true } },
  protocols: {
    href: ['http', 'https', 'mailto'],
    src: ['http', 'https'],
  },
  ancestors: {
    li: ['ol', 'ul'],
    tbody: ['table'],
    td: ['table'],
    th: ['table'],
    thead: ['table'],
    tr: ['table'],
  },
  // Ids are limited by the patterns above, so none need prefixing.
  clobber: [],
  clobberPrefix: '',
  allowComments: false,
  allowDoctypes: false,
};

/** `<br>` at the end of a line is one break, not two. */
export function remarkSingleBreaks() {
  return (tree: Parameters<typeof visit>[0]) => {
    visit(tree, 'break', (_node, index, parent) => {
      const siblings = (parent as { children: unknown[] } | undefined)
        ?.children;
      if (!siblings || !index) return;
      const previous = siblings[index - 1] as { type: string; value?: string };
      if (previous.type !== 'html') return;
      if (!/^<br\s*\/?>$/i.test(previous.value ?? '')) return;
      siblings.splice(index, 1);
      return index;
    });
  };
}

const known = new Set([...tagNames, ...strip]);

/**
 * Keeps code-like text such as `List<String>` visible. It parses as an unknown
 * HTML tag, which the sanitizer would otherwise silently remove.
 */
export function remarkLiteralGenerics() {
  return (tree: Parameters<typeof visit>[0]) => {
    visit(tree, 'html', (node, _index, parent) => {
      const html = node as { type: string; value: string };
      const name = /^<\/?([A-Z]\w*)/.exec(html.value)?.[1];
      if (!name || known.has(name.toLowerCase())) return;
      if ((parent as { type?: string } | undefined)?.type === 'root') return;
      html.type = 'text';
      return SKIP;
    });
  };
}
