import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';

async function renderPost(source: string) {
  const { body, headings } = await renderMarkdown(source);
  return { container: render(body).container, headings };
}

describe('HTML in posts', () => {
  it('formats the supported tags', async () => {
    const { container } = await renderPost(
      [
        '<h2>Two</h2>\n\n<h3>Three</h3>\n\n<h4>Four</h4>',
        '<p><b>b</b> <strong>s</strong> <i>i</i> <em>e</em> <u>u</u></p>',
        '<ul><li>x</li></ul>\n\n<ol><li>y</li></ol>',
        '<blockquote>q</blockquote>\n\n<hr>',
        '<pre><code>z</code></pre>\n\n<a href="https://example.com">l</a>',
        '<figure><img src="https://example.com/a.png" alt="A"><figcaption>C</figcaption></figure>',
      ].join('\n\n')
    );
    const tags =
      'h2 h3 h4 p b strong i em u ul ol li blockquote hr pre code a figure img figcaption';
    for (const tag of tags.split(' ')) {
      expect(container.querySelector(tag), tag).not.toBeNull();
    }
  });

  it('adds HTML headings to the contents and demotes h1', async () => {
    const { container, headings } = await renderPost(
      '<h1>Top</h1>\n\n<h2>Two</h2>\n\n### Three'
    );
    expect(headings.map(({ text, level }) => [text, level])).toEqual([
      ['Top', 2],
      ['Two', 2],
      ['Three', 3],
    ]);
    expect(container.querySelector('h1')).toBeNull();
  });

  it.each([
    '<script>alert(1)</script>',
    '<style>body{display:none}</style>',
    '<iframe src="https://example.com"></iframe>',
    '<svg><script>alert(1)</script></svg>',
    '<object data="x"></object><embed src="x">',
  ])('removes %s', async (html) => {
    const { container } = await renderPost(`Before\n\n${html}\n\nAfter`);
    expect(container.textContent).not.toMatch(/alert|display/);
    expect(
      container.querySelector('script, style, iframe, svg, object, embed')
    ).toBeNull();
    expect(container).toHaveTextContent('Before');
    expect(container).toHaveTextContent('After');
  });

  it('removes event attributes, styles, classes and unsafe links', async () => {
    const { container } = await renderPost(
      [
        '<p onclick="x()" style="color:red" class="fixed" id="root">Text</p>',
        '<img src="x.png" alt="A" onerror="x()">',
        '<a href="javascript:x()">one</a> [two](javascript:x())',
        '<a href="JaVa&#115;cript:x()">three</a>',
        '<a href="data:text/html,x">four</a> <img src="data:image/svg+xml,x">',
      ].join('\n\n')
    );
    const html = container.innerHTML;
    expect(html).not.toMatch(/onclick|onerror|style=|fixed|id="root"/);
    expect(html).not.toMatch(/javascript:|data:/i);
    expect(container).toHaveTextContent('one two');
    expect(container.querySelector('a')).toBeNull();
  });

  it('keeps plain-text paragraphs, line breaks and generics', async () => {
    const { container } = await renderPost(
      'One\r\nTwo\r\n\r\nThree<br>\nFour\n\nA List<String> here'
    );
    expect(container.querySelectorAll('p')).toHaveLength(3);
    expect(container.querySelectorAll('br')).toHaveLength(2);
    expect(container).toHaveTextContent('A List<String> here');
  });
});

describe('images in posts', () => {
  const image = (alt: string) => `![${alt}](https://example.com/${alt}.png)`;

  it('separates images typed right next to text', async () => {
    const { container } = await renderPost(
      `Above\n${image('a')}\nBelow\n${image('b')}\n${image('c')}`
    );
    const blocks = Array.from(container.children, (el) => el.tagName);
    expect(blocks).toEqual(['P', 'FIGURE', 'P', 'FIGURE', 'FIGURE']);
    expect(container.querySelector('br')).toBeNull();
  });

  it('gives linked images their own space and keeps the link', async () => {
    const { container } = await renderPost(
      `[${image('a')}](https://example.com)`
    );
    expect(container.querySelector('figure > a > img')).not.toBeNull();
  });

  it('leaves images within a sentence in place', async () => {
    const { container } = await renderPost(`An ${image('icon')} inline`);
    expect(container.querySelector('p > img')).not.toBeNull();
    expect(container.querySelector('figure')).toBeNull();
  });
});
