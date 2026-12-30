import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
  it('gives repeated headings unique ids that match the contents list', async () => {
    const { body, headings } = await renderMarkdown(
      '## Setup\n\n### Setup\n\n## Setup 1\n\n## Setup'
    );
    const { container } = render(body);
    const ids = Array.from(container.querySelectorAll('h2, h3'), (h) => h.id);
    expect(new Set(ids).size).toBe(4);
    expect(headings.map(({ id }) => id)).toEqual(ids);
    expect(headings[0].text).toBe('Setup');
  });

  it('demotes h1 and keeps the footnotes label out of the contents', async () => {
    const { headings } = await renderMarkdown('# Top\n\nNote[^1]\n\n[^1]: Hi');
    expect(headings).toEqual([{ id: 'top', text: 'Top', level: 2 }]);
  });

  it('highlights code and offers a copy button', async () => {
    const { body } = await renderMarkdown('```java\nint x = 1;\n```');
    const { container } = render(body);
    expect(container.querySelector('.hljs-number')).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: /copy code/i })).toBeVisible();
  });

  it('captions images and falls back to img for unknown hosts', async () => {
    const { body } = await renderMarkdown(
      '![Alt](https://example.com/a.png "Caption")'
    );
    const { container } = render(body);
    expect(screen.getByAltText('Alt')).toHaveAttribute(
      'src',
      'https://example.com/a.png'
    );
    expect(container.querySelector('figcaption')).toHaveTextContent('Caption');
    expect(container.querySelector('p')).toBeNull();
  });

  it('renders text that would be invalid MDX', async () => {
    const { body } = await renderMarkdown('If a < b then {x}');
    const { container } = render(body);
    expect(container).toHaveTextContent('If a < b then {x}');
  });
});
