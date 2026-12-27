// 构建后生成旧 URL 的静态跳转页（GitHub Pages 无法配置 301）。
// 依据 docs/url-map.csv：
//   - 29 篇文章：旧路径 -> /posts/{y}/{m}/{d}/{slug}/
//   - /pages、/History：废弃页面 -> /about/
//   - 旧 .html 别名：archive.html / categories.html / tags.html -> 新页面
// 跳转页写成「旧路径.html」，GitHub Pages 会同时响应无扩展名与 .html 两种形态。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const SITE = 'https://hs-yeah.github.io';

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1);
}

const escHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function redirectHtml(targetPath, label) {
  const encoded = encodeURI(targetPath);
  const canonical = SITE + encoded;
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${escHtml(encoded)}">
<link rel="canonical" href="${escHtml(canonical)}">
<title>页面已迁移 · ${escHtml(label)}</title>
<script>location.replace(${JSON.stringify(encoded)} + location.search + location.hash);</script>
</head>
<body data-pagefind-ignore>
<p>${escHtml(label)} 已迁移到 <a href="${escHtml(encoded)}">${escHtml(canonical)}</a>。</p>
</body>
</html>
`;
}

function writeRedirect(oldPath, targetPath, label) {
  const rel = oldPath.replace(/^\//, '');
  const file = path.join(dist, rel.endsWith('.html') ? rel : rel + '.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, redirectHtml(targetPath, label), 'utf8');
  return file;
}

const csv = parseCsv(fs.readFileSync(path.join(root, 'docs', 'url-map.csv'), 'utf8'));
const header = csv[0];
const idx = (name) => header.indexOf(name);
const rows = csv.slice(1);

const PAGE_REDIRECTS = {
  '/pages': { target: '/about/', label: '页面列表' },
  '/History': { target: '/about/', label: '站点历史' },
};

const EXTRA_ALIASES = [
  { old: '/archive.html', target: '/archive/', label: '归档' },
  { old: '/categories.html', target: '/categories/', label: '分类' },
  { old: '/tags.html', target: '/tags/', label: '标签' },
  { old: '/pages.html', target: '/about/', label: '页面列表' },
  { old: '/History.html', target: '/about/', label: '站点历史' },
];

let postCount = 0;
let pageCount = 0;
const warnings = [];

for (const r of rows) {
  const type = r[idx('type')];
  const oldPath = r[idx('path')];
  const title = r[idx('title')] || oldPath;

  if (type === 'post') {
    const segs = oldPath.replace(/^\/|\/$/g, '').split('/');
    if (segs.length < 4) {
      warnings.push(`无法解析文章旧路径：${oldPath}`);
      continue;
    }
    const [y, m, d] = segs.slice(-4, -1);
    const slug = segs[segs.length - 1];
    const target = `/posts/${y}/${m}/${d}/${slug}/`;
    const expected = path.join(dist, 'posts', y, m, d, slug, 'index.html');
    if (!fs.existsSync(expected)) warnings.push(`新文章页不存在：${target}（期望 ${path.relative(root, expected)}）`);
    writeRedirect(oldPath, target, title);
    postCount++;
  } else if (type === 'page') {
    const rule = PAGE_REDIRECTS[oldPath];
    if (rule) {
      writeRedirect(oldPath, rule.target, rule.label);
      pageCount++;
    }
    // /archive /categories /tags 由新站同名页面承接，无需跳转
  }
}

for (const a of EXTRA_ALIASES) {
  writeRedirect(a.old, a.target, a.label);
  pageCount++;
}

console.log(`[redirects] 文章跳转页 ${postCount} 个，页面跳转页 ${pageCount} 个`);
if (warnings.length) {
  console.warn('[redirects] 警告：');
  for (const w of warnings) console.warn('  - ' + w);
}
if (postCount !== 29) {
  console.error(`[redirects] 期望 29 篇文章跳转页，实际 ${postCount} 个`);
  process.exitCode = 1;
}
