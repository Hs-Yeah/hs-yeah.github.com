import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { excerpt, getPosts, postUrl } from '../utils/posts';
import { SITE } from '../utils/site';

export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site ?? SITE.url,
    trailingSlash: true,
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: excerpt(post, 200),
      link: postUrl(post),
      categories: [...(post.data.categories ?? []), ...(post.data.tags ?? [])],
    })),
    customData: '<language>zh-CN</language>',
  });
}
