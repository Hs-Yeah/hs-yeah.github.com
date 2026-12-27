import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;

export async function getPosts(): Promise<Post[]> {
  const all = await getCollection('posts');
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

const pad = (n: number) => String(n).padStart(2, '0');

export function postParts(p: Post) {
  const d = p.data.date;
  return {
    year: String(d.getUTCFullYear()),
    month: pad(d.getUTCMonth() + 1),
    day: pad(d.getUTCDate()),
  };
}

/** 新 URL：/posts/{y}/{m}/{d}/{slug}/ */
export function postUrl(p: Post): string {
  const { year, month, day } = postParts(p);
  return `/posts/${year}/${month}/${day}/${p.data.slug}/`;
}

export function formatDate(date: Date, style: 'long' | 'short' = 'long'): string {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate();
  if (style === 'short') return `${y}-${pad(m)}-${pad(d)}`;
  return `${y}年${m}月${d}日`;
}

export function isoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** 粗略阅读时长：中文按 350 字/分钟，英文按 220 词/分钟折算 */
export function readingTime(p: Post): number {
  const text = p.body ?? '';
  const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const words = text
    .replace(/[\u4e00-\u9fff]/g, ' ')
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w)).length;
  const minutes = cjk / 350 + words / 220;
  return Math.max(1, Math.round(minutes));
}

/** 去掉 Markdown/HTML 标记，得到纯文本 */
export function plainText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<pre[\s\S]*?<\/pre>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+.*$/gm, ' ')
    .replace(/^\s*[-*+]\s+/gm, ' ')
    .replace(/^\s*\d+\.\s+/gm, ' ')
    .replace(/[*_>~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function excerpt(p: Post, len = 96): string {
  let text = plainText(p.body ?? '');
  // 去掉 ACM 题解开头的固定标题
  text = text.replace(/^题目\s*/, '').replace(/^Problem Description\s*/i, '');
  return text.length > len ? text.slice(0, len).trimEnd() + '…' : text;
}

/* ----------------------------- 分类 ----------------------------- */

export interface CategoryNode {
  /** 原始分类名（用于显示），如 “OS X” */
  name: string;
  /** URL 段：小写、空格转连字符，如 “os-x” */
  slug: string;
  /** 从顶层到当前的 URL 段数组 */
  segments: string[];
  /** 从顶层到当前的显示名数组 */
  names: string[];
  url: string;
  /** 该分类（含子分类）下的全部文章 */
  posts: Post[];
  /** 直接归属该分类（不再往下分）的文章 */
  direct: Post[];
  children: CategoryNode[];
}

export function categorySlug(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-');
}

export function categoryUrl(segments: string[]): string {
  return segments.length ? `/categories/${segments.join('/')}/` : '/categories/';
}

export function buildCategoryTree(posts: Post[]): CategoryNode[] {
  const roots: CategoryNode[] = [];
  const findOrCreate = (list: CategoryNode[], parentSegs: string[], parentNames: string[], name: string): CategoryNode => {
    const slug = categorySlug(name);
    let node = list.find((n) => n.slug === slug && n.name === name);
    if (!node) {
      const segments = [...parentSegs, slug];
      node = {
        name,
        slug,
        segments,
        names: [...parentNames, name],
        url: categoryUrl(segments),
        posts: [],
        direct: [],
        children: [],
      };
      list.push(node);
    }
    return node;
  };

  for (const post of posts) {
    const cats = post.data.categories ?? [];
    let level = roots;
    let segs: string[] = [];
    let names: string[] = [];
    cats.forEach((cat, i) => {
      const node = findOrCreate(level, segs, names, cat);
      node.posts.push(post);
      if (i === cats.length - 1) node.direct.push(post);
      level = node.children;
      segs = node.segments;
      names = node.names;
    });
  }
  const sortTree = (nodes: CategoryNode[]) => {
    nodes.sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name, 'zh'));
    nodes.forEach((n) => sortTree(n.children));
  };
  sortTree(roots);
  return roots;
}

export function flattenCategories(nodes: CategoryNode[]): CategoryNode[] {
  const out: CategoryNode[] = [];
  const walk = (list: CategoryNode[]) => {
    for (const n of list) {
      out.push(n);
      walk(n.children);
    }
  };
  walk(nodes);
  return out;
}

/* ------------------------------ 标签 ------------------------------ */

export interface TagInfo {
  name: string;
  slug: string;
  url: string;
  count: number;
  posts: Post[];
}

export function tagSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}+._-]/gu, '')
    .replace(/^\.+/, '');
}

export function tagUrl(slug: string): string {
  return `/tags/${slug}/`;
}

export function buildTags(posts: Post[]): TagInfo[] {
  const map = new Map<string, TagInfo>();
  for (const post of posts) {
    for (const tag of post.data.tags ?? []) {
      const slug = tagSlug(tag);
      if (!slug) continue;
      let info = map.get(slug);
      if (!info) {
        info = { name: tag, slug, url: tagUrl(slug), count: 0, posts: [] };
        map.set(slug, info);
      }
      info.posts.push(post);
      info.count++;
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh'));
}

/** 按年份分组（降序） */
export function groupByYear(posts: Post[]): { year: string; posts: Post[] }[] {
  const map = new Map<string, Post[]>();
  for (const p of posts) {
    const y = postParts(p).year;
    if (!map.has(y)) map.set(y, []);
    map.get(y)!.push(p);
  }
  return [...map.entries()]
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([year, list]) => ({ year, posts: list }));
}
