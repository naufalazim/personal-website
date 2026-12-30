export const baseUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

// Next replaces `alternates` wholesale when a page sets its own, so every page
// with a canonical URL has to repeat this.
export const rssAlternate = {
  'application/rss+xml': [{ url: '/rss', title: 'Naufal Azim' }],
};
