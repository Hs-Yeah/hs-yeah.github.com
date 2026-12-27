# Hs_Yeah's Blog

个人技术博客，使用 **Astro 7** 静态生成，部署在 GitHub Pages。

- 站点地址：<https://hs-yeah.github.io>
- 旧站（Jekyll-Bootstrap，2014–2015）完整保存在 tag [`legacy-jekyll-2015`](https://github.com/Hs-Yeah/hs-yeah.github.com/releases/tag/legacy-jekyll-2015)
- 旧 URL 对照表：[`docs/url-map.csv`](docs/url-map.csv)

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
