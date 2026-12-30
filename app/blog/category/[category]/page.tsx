import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategories, getCategory } from '@/app/blog/utils';
import { CategoryFilter } from '@/components/blog/category-filter';
import { PostList } from '@/components/blog/post-list';
import { getPublishedPosts } from '@/lib/posts';
import { rssAlternate } from '@/lib/site';

type Props = { params: Promise<{ category: string }> };

async function loadCategory(params: Props['params']) {
  const slug = decodeURIComponent((await params).category);
  const allPosts = await getPublishedPosts();
  const categories = getCategories(allPosts);
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();

  const posts = allPosts.filter(
    (post) => getCategory(post.metadata.tags)?.slug === slug
  );
  return { category, categories, posts };
}

export async function generateStaticParams() {
  return getCategories(await getPublishedPosts()).map(({ slug }) => ({
    category: slug,
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await loadCategory(params);
  return {
    title: `${category.name} posts`,
    description: `Blog posts about ${category.name}.`,
    alternates: {
      canonical: `/blog/category/${category.slug}`,
      types: rssAlternate,
    },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { category, categories, posts } = await loadCategory(params);

  return (
    <section>
      <h1 className="mb-8 text-2xl font-semibold tracking-tighter">
        {category.name}
      </h1>
      <CategoryFilter categories={categories} current={category.slug} />
      <PostList posts={posts} />
    </section>
  );
}
