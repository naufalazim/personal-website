import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  formatDate,
  getCategory,
  getRelatedPosts,
  plainExcerpt,
  readingTime,
} from '@/app/blog/utils';
import { PostList } from '@/components/blog/post-list';
import { TableOfContents } from '@/components/blog/table-of-contents';
import { renderMarkdown } from '@/lib/markdown';
import { getPostBySlug, getPublishedPosts, type BlogPost } from '@/lib/posts';
import { baseUrl, rssAlternate } from '@/lib/site';

type Props = { params: Promise<{ slug: string }> };

const TOC_MIN_HEADINGS = 3;

export async function generateStaticParams() {
  return (await getPublishedPosts()).map(({ slug }) => ({ slug }));
}

function getSeo({ slug, metadata, content }: BlogPost) {
  return {
    url: `${baseUrl}/blog/${slug}`,
    title: metadata.seoTitle || metadata.title,
    description:
      metadata.seoDescription || metadata.summary || plainExcerpt(content),
    image:
      metadata.image ||
      `${baseUrl}/og?title=${encodeURIComponent(metadata.title)}`,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return {};

  const { url, title, description, image } = getSeo(post);
  const { publishedAt, updatedAt, tags } = post.metadata;

  return {
    title,
    description,
    alternates: { canonical: url, types: rssAlternate },
    openGraph: {
      title,
      description,
      type: 'article',
      publishedTime: publishedAt,
      modifiedTime: updatedAt,
      authors: ['Naufal Azim'],
      tags,
      url,
      siteName: 'Naufal Azim',
      images: [{ url: image }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const [{ body, headings }, allPosts] = await Promise.all([
    renderMarkdown(post.content),
    getPublishedPosts(),
  ]);
  const { title, summary, publishedAt, updatedAt, tags } = post.metadata;
  const category = getCategory(tags);
  const related = getRelatedPosts(post, allPosts);
  const seo = getSeo(post);

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: title,
    description: seo.description,
    datePublished: publishedAt,
    dateModified: updatedAt,
    image: seo.image,
    url: seo.url,
    mainEntityOfPage: seo.url,
    articleSection: category?.name,
    keywords: tags.length > 0 ? tags : undefined,
    author: { '@type': 'Person', name: 'Naufal Azim', url: baseUrl },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          // Escaped so post text can't close the script element.
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />
      <article>
        <header className="mb-10 md:mb-12">
          {category && (
            <Link
              href={`/blog/category/${category.slug}`}
              className="mb-3 inline-block text-(--post-accent) hover:underline"
            >
              {category.name}
            </Link>
          )}
          <h1 className="post-title">{title}</h1>
          {summary && <p className="post-summary mt-5">{summary}</p>}
          <div className="mt-6 flex flex-wrap gap-x-5 text-sm text-muted-foreground">
            <time dateTime={publishedAt}>{formatDate(publishedAt)}</time>
            <span>{readingTime(post.content)} min read</span>
          </div>
        </header>
        <div className="post-layout">
          {headings.length >= TOC_MIN_HEADINGS && (
            <TableOfContents headings={headings} />
          )}
          <div className="post-body font-serif">{body}</div>
        </div>
      </article>

      {related.length > 0 && (
        <section
          aria-labelledby="related-posts"
          className="mt-20 border-t pt-10"
        >
          <h2
            id="related-posts"
            className="mb-8 text-xl font-semibold tracking-tighter"
          >
            Related posts
          </h2>
          <PostList posts={related} headingLevel="h3" />
        </section>
      )}
    </>
  );
}
