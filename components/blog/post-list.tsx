import Link from 'next/link';
import { formatDate, getCategory } from '@/app/blog/utils';
import type { BlogPostMeta } from '@/lib/posts';

export function PostMeta({ post }: { post: BlogPostMeta }) {
  const { publishedAt, tags } = post.metadata;
  const category = getCategory(tags);

  return (
    <div className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
      <time dateTime={publishedAt}>{formatDate(publishedAt)}</time>
      {category && (
        <Link
          href={`/blog/category/${category.slug}`}
          className="text-(--post-accent) hover:underline"
        >
          {category.name}
        </Link>
      )}
    </div>
  );
}

export function PostList({
  posts,
  headingLevel: Heading = 'h2',
}: {
  posts: BlogPostMeta[];
  headingLevel?: 'h2' | 'h3';
}) {
  return (
    <ul className="flex flex-col gap-10">
      {posts.map((post) => (
        <li key={post.slug}>
          <PostMeta post={post} />
          <Heading className="mt-1.5 font-serif text-2xl leading-snug font-semibold tracking-tight text-balance">
            <Link
              href={`/blog/${post.slug}`}
              className="decoration-1 underline-offset-4 hover:underline"
            >
              {post.metadata.title}
            </Link>
          </Heading>
          {post.metadata.summary && (
            <p className="mt-1.5 text-pretty text-muted-foreground">
              {post.metadata.summary}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
