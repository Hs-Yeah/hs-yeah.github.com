import type { APIContext } from 'astro';
import {
  buildCategoryTree,
  buildTags,
  flattenCategories,
  getPosts,
  postUrl,
} from '../utils/posts';
import { SITE } from '../utils/site';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET(context: APIContext) {
  const site = (context.site ?? new URL(SITE.url)).toString().replace(/\/$/, '');
  const posts = await getPosts();
  const cats = flattenCategories(buildCategoryTree(posts));
  const tags = buildTags(posts);

  const urls: { loc: string; lastmod?: string; priority?: string }[] = [
    { loc: '/', priority: '1.0', lastmod: posts[0]?.data.date.toISOString() },
    { loc: '/posts/', priority: '0.8', lastmod: posts[0]?.data.date.toISOString() },
    { loc: '/archive/', priority: '0.6' },
    { loc: '/categories/', priority: '0.6' },
    { loc: '/tags/', priority: '0.6' },
    { loc: '/search/', priority: '0.3' },
    { loc: '/about/', priority: '0.4' },
    ...cats.map((c) => ({
      loc: c.url,
      priority: '0.5',
      lastmod: c.posts[0]?.data.date.toISOString(),
    })),
    ...tags.map((t) => ({
      loc: t.url,
      priority: '0.4',
      lastmod: t.posts[0]?.data.date.toISOString(),
    })),
    ...posts.map((p) => ({
      loc: postUrl(p),
      priority: '0.7',
      lastmod: p.data.date.toISOString(),
    })),
  ];

  const body = urls
    .map(
      (u) =>
        `  <url><loc>${esc(site + encodeURI(u.loc))}</loc>${
          u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''
        }${u.priority ? `<priority>${u.priority}</priority>` : ''}</url>`,
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
