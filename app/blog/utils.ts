import type { BlogPostMeta } from '@/lib/posts';

export function formatDate(date: string, includeRelative = false) {
  const currentDate = new Date();
  if (!date.includes('T')) {
    date = `${date}T00:00:00`;
  }
  const targetDate = new Date(date);

  const yearsAgo = currentDate.getFullYear() - targetDate.getFullYear();
  const monthsAgo = currentDate.getMonth() - targetDate.getMonth();
  const daysAgo = currentDate.getDate() - targetDate.getDate();

  let formattedDate = '';

  if (yearsAgo > 0) {
    formattedDate = `${yearsAgo}y ago`;
  } else if (monthsAgo > 0) {
    formattedDate = `${monthsAgo}mo ago`;
  } else if (daysAgo > 0) {
    formattedDate = `${daysAgo}d ago`;
  } else {
    formattedDate = 'Today';
  }

  const fullDate = targetDate.toLocaleString('en-us', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  if (!includeRelative) {
    return fullDate;
  }

  return `${fullDate} (${formattedDate})`;
}

const NON_WORD = new RegExp('[^\\p{L}\\p{N}_-]+', 'gu');

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/&/g, '-and-')
    .replace(NON_WORD, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}

const WORDS_PER_MINUTE = 225;

export function readingTime(markdown: string) {
  const words = markdown.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Plain-text opening of a post, for meta descriptions when it has no excerpt. */
export function plainExcerpt(markdown: string, maxLength = 155) {
  const text = markdown
    .replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, ' ')
    .replace(/^#{1,6}\s.*$/gm, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[\^[^\]]+\]:?/g, '')
    .replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/[*`~>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).replace(/\s+\S*$/, '')}…`;
}

export type Category = { slug: string; name: string };

/** A post's first tag is its category. */
export function getCategory(tags: string[]): Category | undefined {
  const name = tags[0];
  const slug = name && slugify(name);
  return slug ? { slug, name } : undefined;
}

export function getCategories(posts: BlogPostMeta[]): Category[] {
  const bySlug = new Map<string, Category>();
  posts.forEach((post) => {
    const category = getCategory(post.metadata.tags);
    if (category && !bySlug.has(category.slug)) {
      bySlug.set(category.slug, category);
    }
  });
  return Array.from(bySlug.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

/** Posts sharing the most tags with `current`; ties keep newest-first order. */
export function getRelatedPosts(
  current: BlogPostMeta,
  posts: BlogPostMeta[],
  limit = 3
): BlogPostMeta[] {
  const tags = new Set(current.metadata.tags.map(slugify));
  return posts
    .filter((post) => post.slug !== current.slug)
    .map((post) => ({
      post,
      shared: post.metadata.tags.filter((tag) => tags.has(slugify(tag))).length,
    }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .slice(0, limit)
    .map(({ post }) => post);
}
