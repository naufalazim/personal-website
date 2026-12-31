import { describe, expect, it } from 'vitest';
import {
  formatMarkdown,
  imageMarkdown,
  insertBlock,
  type Edit,
} from './format-markdown';

const apply = (value: string, edit: Edit) =>
  value.slice(0, edit.start) + edit.text + value.slice(edit.end);

describe('formatMarkdown', () => {
  it.each([
    ['bold', 'a **word** b'],
    ['italic', 'a *word* b'],
    ['code', 'a `word` b'],
    ['link', 'a [word](https://) b'],
    ['h2', '## a word b'],
    ['h3', '### a word b'],
    ['list', '- a word b'],
    ['quote', '> a word b'],
  ] as const)('applies %s to the selection', (format, expected) => {
    const value = 'a word b';
    expect(apply(value, formatMarkdown(value, 2, 6, format))).toBe(expected);
  });

  it('keeps the text selected, so a second click undoes it', () => {
    const edit = formatMarkdown('a word b', 2, 6, 'bold');
    const bold = apply('a word b', edit);
    const undo = formatMarkdown(bold, edit.selectStart, edit.selectEnd, 'bold');
    expect(apply(bold, undo)).toBe('a word b');
  });

  it('adds italic to bold text instead of breaking it', () => {
    const edit = formatMarkdown('**word**', 2, 6, 'italic');
    expect(apply('**word**', edit)).toBe('***word***');
  });

  it('lists every selected line and fences multi-line code', () => {
    expect(apply('a\nb', formatMarkdown('a\nb', 0, 3, 'list'))).toBe(
      '- a\n- b'
    );
    expect(apply('a\nb', formatMarkdown('a\nb', 0, 3, 'code'))).toBe(
      '```\na\nb\n```\n'
    );
  });
});

describe('images', () => {
  it('go between paragraphs with blank lines around them', () => {
    expect(apply('One\nTwo', insertBlock('One\nTwo', 3, 3, 'IMG'))).toBe(
      'One\n\nIMG\n\nTwo'
    );
  });

  it('escape alt text and captions', () => {
    expect(imageMarkdown('u', 'a [b]', 'say "hi"')).toBe(
      '![a \\[b\\]](u "say \\"hi\\"")'
    );
  });
});
