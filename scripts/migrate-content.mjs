// 一次性迁移脚本：把旧 Jekyll 的 _posts/*.md 转成 Astro 内容集合格式。
// 用法：node scripts/migrate-content.mjs
// 说明：正文只做机械转换（highlight/raw/图片引用），不做内容改写。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const postsDir = path.join(root, '_posts');
const outDir = path.join(root, 'src', 'content', 'posts');
const assetsOut = path.join(root, 'src', 'assets', 'images', 'posts');
const oldAssets = path.join(root, 'assets', 'images', 'posts');

// 旧图片文件名 -> 新 ASCII 文件名（避免空格与中文在 Markdown/构建链路里出问题）
const IMAGE_MAP = {
  'HDOJ-1016.gif': 'hdoj-1016.gif',
  'OS X Bash Configuration - Screenshot.png': 'os-x-bash-configuration-screenshot.png',
  'Sicily-ZSUCPC2004-1009_1.jpg': 'sicily-zsucpc2004-1009-1.jpg',
  'Sicily-ZSUCPC2004-1009_2.jpg': 'sicily-zsucpc2004-1009-2.jpg',
  '骰神秘笈-1.png': 'toushen-miji-1.png',
  '骰神秘笈-2.png': 'toushen-miji-2.png',
  '骰神秘笈-3.png': 'toushen-miji-3.png',
  '骰神秘笈-4.png': 'toushen-miji-4.png',
  '骰神秘笈-5.png': 'toushen-miji-5.png',
};

const LANG_MAP = { 'C++': 'cpp', 'c++': 'cpp' };

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.length > 1);
}

const csv = parseCsv(fs.readFileSync(path.join(root, 'docs', 'url-map.csv'), 'utf8'));
const header = csv[0];
const idx = (name) => header.indexOf(name);
const legacyByFile = new Map();
for (const r of csv.slice(1)) {
  if (r[idx('type')] === 'post') legacyByFile.set(r[idx('source_file')], r[idx('path')]);
}

function parseFrontMatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: text };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const mm = line.match(/^([A-Za-z_]+)\s*:\s*(.*)$/);
    if (!mm) continue;
    data[mm[1]] = mm[2].trim();
  }
  return { data, body: text.slice(m[0].length) };
}

function parseList(raw) {
  if (!raw) return [];
  let s = raw.trim();
  if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1);
  if (!s.trim()) return [];
  return s.split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
}

function convertHighlight(body) {
  return body.replace(/\{%\s*highlight\s+([^\s%]+)\s*%\}([\s\S]*?)\{%\s*endhighlight\s*%\}/g, (_, lang, code) => {
    const l = LANG_MAP[lang] || lang.toLowerCase();
    const trimmed = code.replace(/^\r?\n/, '').replace(/\s+$/, '');
    return '```' + l + '\n' + trimmed + '\n```';
  });
}

// 旧文章用 `# 题目` 作为正文一级标题；页面 h1 由布局承担，这里整体降一级（跳过代码块与 <pre>）
function shiftHeadings(body) {
  let inFence = false;
  let inPre = false;
  return body
    .split('\n')
    .map((line) => {
      if (/^```/.test(line)) {
        inFence = !inFence;
        return line;
      }
      if (inFence) return line;
      if (/<pre\b/i.test(line)) inPre = true;
      const out = inPre ? line : line.replace(/^(#{1,5})(\s+)/, (_, h, sp) => '#'.repeat(h.length + 1) + sp);
      if (/<\/pre>/i.test(line)) inPre = false;
      return out;
    })
    .join('\n');
}

function convertPreImages(body, file) {
  return body.replace(/<pre>([\s\S]*?)<\/pre>/g, (whole, inner) => {
    if (!/<img\b/i.test(inner)) return whole;
    const parts = [];
    let last = 0;
    const re = /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
    let m;
    let n = 0;
    while ((m = re.exec(inner))) {
      parts.push({ text: inner.slice(last, m.index), src: m[1] });
      last = m.index + m[0].length;
      n++;
    }
    parts.push({ text: inner.slice(last), src: null });
    const out = [];
    parts.forEach((p, i) => {
      const t = p.text.replace(/^\s*\n/, '').replace(/\s+$/, '');
      if (t.trim()) out.push('<pre>\n' + t + '\n</pre>');
      if (p.src) {
        const name = p.src.split('/').pop();
        const newName = IMAGE_MAP[name] || name;
        const alt = parts.length > 2 ? `题目示意图 ${i + 1}` : '题目示意图';
        out.push(`![${alt}](../../assets/images/posts/${newName})`);
      }
    });
    return out.join('\n\n');
  });
}

function convertImages(body) {
  // 先处理 Markdown 图片（目标里可能含空格/中文），再兜底处理其余绝对路径
  return body
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, dest) => {
      const name = dest.trim().split('/').pop();
      const newName = IMAGE_MAP[name] || name;
      return `![${alt}](../../assets/images/posts/${newName})`;
    })
    .replace(/(?<!\.\.)\/assets\/images\/posts\/([^)"'\s]+)/g, (_, name) => {
      const newName = IMAGE_MAP[name] || name;
      return `../../assets/images/posts/${newName}`;
    });
}

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(assetsOut, { recursive: true });

// 复制图片（ASCII 新文件名）
for (const [oldName, newName] of Object.entries(IMAGE_MAP)) {
  const src = path.join(oldAssets, oldName);
  if (!fs.existsSync(src)) { console.warn('missing image:', oldName); continue; }
  fs.copyFileSync(src, path.join(assetsOut, newName));
}

const files = fs.readdirSync(postsDir).filter((f) => f.endsWith('.md')).sort();
let count = 0;
for (const file of files) {
  const raw = fs.readFileSync(path.join(postsDir, file), 'utf8');
  const { data, body } = parseFrontMatter(raw);
  const fm = file.match(/^(\d{4})-(\d{2})-(\d{2})-(.+)\.md$/);
  if (!fm) { console.warn('skip (bad filename):', file); continue; }
  const [, y, mo, d, fileSlug] = fm;
  const legacyPath = legacyByFile.get(file);
  if (!legacyPath) { console.warn('no legacy path for', file); continue; }
  const slug = decodeURIComponent(legacyPath.split('/').pop());
  if (slug !== fileSlug) console.warn('slug mismatch:', file, '->', slug);

  const title = data.title || slug;
  const categories = parseList(data.categories);
  const tags = parseList(data.tag ?? data.tags ?? '');

  let b = body;
  // 1) 保护 {% raw %}...{% endraw %} 内部文本，避免被后续 Liquid 规则误伤
  const rawBlocks = [];
  b = b.replace(/\{%\s*raw\s*%\}([\s\S]*?)\{%\s*endraw\s*%\}/g, (_, inner) => {
    rawBlocks.push(inner);
    return `\u0000RAW${rawBlocks.length - 1}\u0000`;
  });
  // 2) highlight 代码块 -> 围栏代码块
  b = convertHighlight(b);
  // 3) 还原 raw 内容（去掉 raw 标签本身）
  b = b.replace(/\u0000RAW(\d+)\u0000/g, (_, i) => rawBlocks[Number(i)]);
  // 4) 正文标题整体降一级（# -> ##），页面标题由布局的 h1 承担
  b = shiftHeadings(b);
  // 5) <pre> 内的 <img> -> Markdown 图片（让 Astro 能优化）
  b = convertPreImages(b, file);
  // 5) 图片路径 -> 相对路径 + ASCII 文件名
  b = convertImages(b);
  // 6) 行尾统一 LF
  b = b.replace(/\r\n/g, '\n');

  const front = [
    '---',
    `title: ${JSON.stringify(title)}`,
    `date: ${y}-${mo}-${d}`,
    `categories: ${JSON.stringify(categories)}`,
    `tags: ${JSON.stringify(tags)}`,
    `slug: ${JSON.stringify(slug)}`,
    `legacyPath: ${JSON.stringify(legacyPath)}`,
    '---',
    '',
  ].join('\n');

  fs.writeFileSync(path.join(outDir, file), front + b, 'utf8');
  count++;
}
console.log(`migrated ${count} posts -> ${path.relative(root, outDir)}`);
console.log(`copied ${Object.keys(IMAGE_MAP).length} images -> ${path.relative(root, assetsOut)}`);
