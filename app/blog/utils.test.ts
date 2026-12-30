import { describe, expect, it } from 'vitest';
import type { BlogPostMeta } from '@/lib/posts';
import {
  formatDate,
  getCategories,
  getRelatedPosts,
  plainExcerpt,
  readingTime,
  slugify,
} from './utils';

function post(slug: string, tags: string[]): BlogPostMeta {
  return {
    slug,
    metadata: {
      title: slug,
      publishedAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      summary: '',
      tags,
    },
  };
}

describe('formatDate', () => {
  it('formats a date-only string as a full date', () => {
    expect(formatDate('2024-04-08')).toBe('April 8, 2024');
  });

  it('includes a relative suffix when requested', () => {
    const result = formatDate('2024-04-08', true);
    expect(result).toContain('April 8, 2024');
    expect(result).toMatch(/\(\d+(y|mo|d) ago|\(Today\)/);
  });
});

describe('slugify', () => {
  it('handles punctuation, ampersands and non-Latin text', () => {
    expect(slugify('Batch & Streaming: why?')).toBe('batch-and-streaming-why');
    expect(slugify('日本語 text')).toBe('日本語-text');
  });
});

describe('readingTime', () => {
  it('never drops below a minute and rounds to the nearest', () => {
    expect(readingTime('hello')).toBe(1);
    expect(readingTime('word '.repeat(900))).toBe(4);
  });
});

describe('plainExcerpt', () => {
  it('strips markdown and truncates on a word boundary', () => {
    expect(
      plainExcerpt('# Title\n\nSome *bold* [link](/x).\n\n```js\ncode\n```')
    ).toBe('Some bold link.');
    expect(plainExcerpt('alpha beta gamma', 12)).toBe('alpha beta…');
  });
});

describe('getCategories', () => {
  it('uses the first tag and merges spellings', () => {
    const posts = [
      post('a', ['Java', 'x']),
      post('b', ['java']),
      post('c', []),
    ];
    expect(getCategories(posts)).toEqual([{ slug: 'java', name: 'Java' }]);
  });
});

describe('getRelatedPosts', () => {
  it('ranks by shared tags, excluding itself and unrelated posts', () => {
    const current = post('me', ['Java', 'Spring']);
    const related = getRelatedPosts(current, [
      current,
      post('one', ['java']),
      post('none', ['CSS']),
      post('two', ['Spring', 'Java']),
    ]);
    expect(related.map(({ slug }) => slug)).toEqual(['two', 'one']);
  });
});
