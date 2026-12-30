import Link from 'next/link';
import { formatDate } from 'app/blog/utils';
import { getPublishedPosts } from '@/lib/posts';

export async function BlogPosts({ limit }: { limit?: number } = {}) {
  const allBlogs = await getPublishedPosts(limit);

  return (
    <div>
      {allBlogs.map((post) => (
        <Link
          key={post.slug}
          className="flex flex-col space-y-1 mb-4"
          href={`/blog/${post.slug}`}
        >
          <div className="w-full flex flex-col md:flex-row space-x-0 md:space-x-2">
            <p className="text-neutral-600 dark:text-neutral-400 w-40 shrink-0 tabular-nums">
              {formatDate(post.metadata.publishedAt, false)}
            </p>
            <p className="font-serif font-semibold text-neutral-900 dark:text-neutral-100 tracking-tight">
              {post.metadata.title}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}
