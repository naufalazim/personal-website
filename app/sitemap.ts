import type { MetadataRoute } from 'next';
import { getCategories } from '@/app/blog/utils';
import { getPublishedPosts } from '@/lib/posts';
import { baseUrl } from '@/lib/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPublishedPosts();

  return [
    { url: baseUrl },
    { url: `${baseUrl}/blog` },
    ...getCategories(posts).map(({ slug }) => ({
      url: `${baseUrl}/blog/category/${encodeURIComponent(slug)}`,
    })),
    ...posts.map((post) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: post.metadata.updatedAt,
    })),
  ];
}
