import type { APIContext } from 'astro';
import { excerpt, getPosts, postUrl } from '../utils/posts';
import { SITE } from '../utils/site';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET(context: APIContext) {
  const posts = await getPosts();
  const site = (context.site ?? new URL(SITE.url)).toString().replace(/\/$/, '');
  const updated = posts[0]?.data.date ?? new Date();

  const entries = posts
    .map((post) => {
      const href = site + encodeURI(postUrl(post));
      return `  <entry>
    <title>${esc(post.data.title)}</title>
    <link href="${esc(href)}" rel="alternate" type="text/html"/>
    <id>${esc(href)}</id>
    <published>${post.data.date.toISOString()}</published>
    <updated>${post.data.date.toISOString()}</updated>
    <summary>${esc(excerpt(post, 200))}</summary>
  </entry>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="zh-CN">
  <title>${esc(SITE.title)}</title>
  <subtitle>${esc(SITE.description)}</subtitle>
  <link href="${site}/atom.xml" rel="self" type="application/atom+xml"/>
  <link href="${site}/" rel="alternate" type="text/html"/>
  <id>${site}/</id>
  <updated>${updated.toISOString()}</updated>
  <author>
    <name>${esc(SITE.author.name)}</name>
  </author>
${entries}
</feed>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
