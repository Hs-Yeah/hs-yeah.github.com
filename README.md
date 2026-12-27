# Hs_Yeah's Blog

一个 Windows Phone（Metro / Modern UI）风格的个人技术博客，使用 **Astro 7** 静态生成，部署在 GitHub Pages。

- 站点地址：<https://hs-yeah.github.io>
- 旧站（Jekyll-Bootstrap，2014–2015）完整保存在 tag [`legacy-jekyll-2015`](https://github.com/Hs-Yeah/hs-yeah.github.com/releases/tag/legacy-jekyll-2015)
- 翻新方案、设计规范与实施记录：[`docs/renovation-plan.md`](docs/renovation-plan.md)；旧 URL 对照表：[`docs/url-map.csv`](docs/url-map.csv)

## 技术栈

| 能力 | 方案 |
|---|---|
| 静态框架 | Astro 7（`output: 'static'`，`build.format: 'directory'`） |
| 内容 | `src/content/posts/*.md`（Content Collections + `glob` loader + zod） |
| 样式 | 手写 CSS：设计令牌 / 主题与 20 个 WP8 强调色 / 组件 / 动效四层 |
| 字体 | Selawik（`@fontsource/selawik`，与 Segoe UI 度量兼容的微软开源字体） |
| 代码高亮 | Shiki 双主题（`github-dark` / `github-light`），CSS 变量切换 |
| 图片 | `astro:assets`（sharp，`layout: 'constrained'`，输出 webp + srcset） |
| 搜索 | Pagefind（构建后索引，仅收录文章正文） |
| 评论 | giscus（GitHub Discussions） |
| 订阅 | `/rss.xml`（`@astrojs/rss`）、`/atom.xml`、`/sitemap.xml`、`/robots.txt` |
| 部署 | GitHub Actions → GitHub Pages |

## 本地开发

要求 Node 22+。

```bash
npm ci
npm run dev        # http://localhost:4321 ，开发模式不含搜索索引
npm run build      # astro build → pagefind 索引 → 生成旧 URL 跳转页
npm run preview    # 预览构建产物（含搜索）
```

`npm run build` 依次执行：

1. `astro build`：输出页面到 `dist/`
2. `pagefind --site dist`：生成 `dist/pagefind/` 搜索索引
3. `node scripts/build-redirects.mjs`：按 `docs/url-map.csv` 生成旧路径跳转页（29 篇文章 + 7 个页面别名）

## 目录结构

```
src/
  content.config.ts        posts 集合 schema（title / date / categories / tags / slug / legacyPath）
  content/posts/           29 篇文章（由 scripts/migrate-content.mjs 从旧 _posts 迁移生成）
  assets/images/posts/     文章图片（ASCII 文件名，供 astro:assets 优化）
  utils/site.ts            站点信息、20 个强调色、giscus 配置
  utils/posts.ts           排序、URL、分类树、标签、按年分组
  layouts/                 BaseLayout（head / AppBar / 导航脚本）、PostLayout
  components/              Icon、AppBar、Giscus、PostItem
  pages/                   首页、/posts/（Pivot）、文章页、归档、分类、标签、搜索、关于、404、RSS/Atom/Sitemap
  styles/                  tokens.css / base.css / components.css / motion.css
  scripts/                 navigation.ts（WP 风格导航与转场）、app.ts（页面交互）
scripts/                   内容迁移脚本、跳转页生成脚本
docs/                      翻新方案与 URL 对照表
public/                    favicon.svg、robots.txt、keybase.txt
.github/workflows/         deploy.yml
```

## URL 规则

| 类型 | 规则 |
|---|---|
| 文章 | `/posts/{yyyy}/{mm}/{dd}/{slug}/`（slug 保留原大小写与中文） |
| 旧文章路径 | `/…/yyyy/mm/dd/slug.html` → 跳转页（meta refresh + `location.replace` + canonical + noindex） |
| 分类 | `/categories/`、`/categories/{segment}/`、`/categories/{segment}/{segment}/`（小写、空格转连字符） |
| 标签 | `/tags/`、`/tags/{slug}/` |
| 页面 | `/`、`/posts/`、`/archive/`、`/search/`、`/about/`、`/404.html` |

## 视觉与动效

- **主题**：纯黑 / 纯白两套，默认深色 + Cyan `#1BA1E2`；底栏面板可切换深浅主题与 20 个 WP8 官方强调色，写入 `localStorage`（`wp-theme` / `wp-accent`），首屏内联脚本防闪烁。
- **转场**（`src/scripts/navigation.ts`，自研导航控制器，拦截同源点击 → `fetch` + `DOMParser` → 替换 `#main`）：
  - **Turnstile**：普通链接前进 / 后退，WinJS 时长与曲线（出 128ms、进 300ms，`rotateY` + 透明度）
  - **Continuum**：点击文章列表项时旧页缩小淡出、被点项克隆为飞行块落到文章标题，新页放大入场
  - 浏览器前进 / 后退通过 `history.state.wpIdx` 判断方向；滚动位置按条目保存与恢复
  - 失败、跨域、新标签、下载、锚点等场景回退为浏览器原生跳转
- **其他**：磁贴 Tilt 按压、磁贴首次入场 stagger（33ms）、宽磁贴 7s 翻面、底栏上滑面板（Slide）、`prefers-reduced-motion` 下全部降级为直接切换。
- 调试：控制台 `window.__wpNav.navigate(url, { direction, mode, kind })`。

## 部署（GitHub Actions + Pages）

1. 推送到 `master` 触发 `.github/workflows/deploy.yml`：Node 22 → `npm ci` → `npm run build` → 上传 `dist` → 部署 Pages。
2. 仓库 **Settings → Pages → Build and deployment → Source** 需选择 **GitHub Actions**（原来为 Deploy from a branch）。
3. 无需 `CNAME`，站点使用默认的 `https://hs-yeah.github.io`。

## 启用评论（giscus）

1. 在仓库 **Settings → General → Features** 勾选 **Discussions**，并新建一个 Announcements 类型的分类（默认已有）。
2. 安装 giscus App：<https://github.com/apps/giscus>，授权本仓库。
3. 打开 <https://giscus.app>，填入仓库 `Hs-Yeah/hs-yeah.github.com`，选择分类，复制生成的 `data-repo-id` 与 `data-category-id`。
4. 填入 `src/utils/site.ts` 的 `SITE.giscus.repoId` 与 `categoryId`，重新构建即可。未填写时文章页显示“评论区待启用”的说明占位。

## 内容维护

- 新文章直接放在 `src/content/posts/`，文件名即 slug（保留大小写，可含中文），front matter：

```yaml
---
title: 文章标题
date: 2026-12-26 12:00:00 +0800
categories: [ACM, DFS]
tags: [ICPC]
slug: My-Post
legacyPath: /acm/dfs/2014/05/19/My-Post   # 可选：需要为旧路径生成跳转页时填写
---
```

- 正文标题从 `##` 开始（页面已渲染 `<h1>` 作为标题）。
- 图片放在 `src/assets/images/posts/`，正文用相对路径引用，例如 `![说明](../../assets/images/posts/xxx.png)`。
- `scripts/migrate-content.mjs` 是 Jekyll → Astro 的一次性迁移脚本，保留用于追溯；日常新增文章不需要运行它。

## License

[MIT](LICENSE)
