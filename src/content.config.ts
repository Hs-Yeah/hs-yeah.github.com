import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    categories: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    /** 保留旧 slug 的原始大小写与中文，用于新 URL /posts/{y}/{m}/{d}/{slug}/ */
    slug: z.string(),
    /** 旧 Jekyll URL 路径（已解码），用于生成 29 个跳转页 */
    legacyPath: z.string(),
  }),
});

export const collections = { posts };
