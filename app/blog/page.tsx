import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getCategories } from '@/app/blog/utils';
import { CategoryFilter } from '@/components/blog/category-filter';
import { PostList, PostMeta } from '@/components/blog/post-list';
import { getPublishedPosts } from '@/lib/posts';
import { rssAlternate } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Read my blog.',
  alternates: { canonical: '/blog', types: rssAlternate },
};

export default async function Page() {
  const posts = await getPublishedPosts();
  const [featured, ...rest] = posts;

  return (
    <section>
      <h1 className="mb-8 text-2xl font-semibold tracking-tighter">My Blog</h1>
      <CategoryFilter categories={getCategories(posts)} />

      {!featured && (
        <p className="text-muted-foreground">No posts published yet.</p>
      )}

      {featured && (
        <article>
          {featured.metadata.image && (
            <div className="relative mb-6 aspect-video overflow-hidden rounded-lg bg-muted">
              <Image
                src={featured.metadata.image}
                alt=""
                fill
                priority
                sizes="(min-width: 720px) 680px, calc(100vw - 40px)"
                className="object-cover"
              />
            </div>
          )}
          <PostMeta post={featured} />
          <h2 className="post-title mt-3">
            <Link
              href={`/blog/${featured.slug}`}
              className="decoration-2 underline-offset-[0.15em] hover:underline"
            >
              {featured.metadata.title}
            </Link>
          </h2>
          {featured.metadata.summary && (
            <p className="post-summary mt-4">{featured.metadata.summary}</p>
          )}
        </article>
      )}

      {rest.length > 0 && (
        <div className="mt-14 border-t pt-12">
          <PostList posts={rest} />
        </div>
      )}
    </section>
  );
}
