import { getPublishedPosts } from '@/lib/posts';
import { baseUrl } from '@/lib/site';

export const dynamic = 'force-static';

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

function escapeXml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

export async function GET() {
  const posts = await getPublishedPosts();

  const items = posts
    .map(({ slug, metadata }) => {
      const url = escapeXml(`${baseUrl}/blog/${slug}`);
      return [
        '    <item>',
        `      <title>${escapeXml(metadata.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid>${url}</guid>`,
        metadata.summary &&
          `      <description>${escapeXml(metadata.summary)}</description>`,
        ...metadata.tags.map(
          (tag) => `      <category>${escapeXml(tag)}</category>`
        ),
        `      <pubDate>${new Date(metadata.publishedAt).toUTCString()}</pubDate>`,
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Naufal Azim</title>
    <link>${baseUrl}</link>
    <description>Naufal Azim's blog RSS feed</description>
    <language>en</language>
    <atom:link href="${baseUrl}/rss" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;

  return new Response(feed, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
