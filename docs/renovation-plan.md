# 博客翻新方案

> 范围：框架选型调研、迁移方案、Windows Phone（Metro / Modern UI）风格与转场动效规范  
> 状态：**仅方案文档，尚未改动任何代码、配置或文章**  
> 调研数据截至：2026-12-26  
> 线上快照：2026-12-26 实测 `https://hs-yeah.github.io` 仍在线，已抓取 `sitemap.xml` 并逐条核验，完整清单见 `docs/url-map.csv`（35 条：29 篇文章 + 6 个页面）  
> 站点：`hs-yeah.github.io`（仓库 `Hs-Yeah/hs-yeah.github.com`，`master` 分支，无自定义域名）



---

## 0. 结论速览（TL;DR）

| 事项     | 建议                                                                                                | 理由                                                                              |
| ------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 目标框架   | **Astro（7.x）**                                                                                    | 内容站当前默认选择；Markdown 内容集合 + 零 JS 默认输出；内置 Shiki 高亮、RSS、Sitemap、图片优化；自定义 UI 和动效完全可控 |
| 备选框架   | Eleventy（Liquid 同源，模板改动最小）/ Hugo（最快，但 Go 模板陡）                                                     | 见 §2.4 决策矩阵                                                                     |
| 不推荐    | 留在 Jekyll、Next.js、VitePress                                                                       | Jekyll 发版停滞；Next.js 对 29 篇文章过重；VitePress 面向文档站，博客功能要自己写                         |
| 文章迁移   | 29 篇 Markdown **正文零重写**，只做机械转换：front matter 规范化、22 处 `{% highlight %}` 转围栏代码块、4 处 `{% raw %}` 去标签 | 内容总量约 105 KB / 3,186 行，体量小，可脚本化 + 人工抽查                                          |
| URL 策略 | **29 篇文章 URL 全部 1:1 保留**（含大小写、无尾部斜杠）；`/History`、`/pages` 等旧页面做跳转页                                 | 实测旧 URL 区分大小写且不带尾斜杠；GitHub Pages 无法配置 301，必须靠输出形态与跳转页兼容，见 §4.3                  |
| 视觉风格   | Windows Phone 8 深色主题为默认：纯黑底、Segoe WP 式字体、强调色可切换（20 色）、Live Tiles 首页、底部应用栏、零圆角零阴影                  | §5 完整设计规范                                                                       |
| 转场动效   | **Turnstile（旋转门）作为前进/后退主转场**，严格「先出后进」，前进/后退方向镜像；辅以 Tilt 按压反馈、Slide 上滑面板、Live Tile 翻转              | 数值取自 WinJS 3/4 源码（128 ms + 300 ms），见 §6                                         |
| 动效实现   | 自研轻量导航控制器（约 150–250 行原生 TS，拦截同源链接 + fetch + History API），**与 SSG 解耦**                             | 不依赖框架运行时；禁用 JS 或降级时退化为普通整页跳转                                                    |
| 部署     | GitHub Actions 构建 → GitHub Pages 发布（Pages Source 改为 GitHub Actions）                               | 保留仓库和 `master` 分支，旧站打 tag 备份，可回滚                                                |

**需要你拍板的 9 个问题见 §9。**

---

## 1. 现状盘点

### 1.1 技术栈

| 项    | 现状                                                  | 备注                                                                                  |
| ---- | --------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 生成器  | Jekyll `~> 3.1`（`Gemfile`），GitHub Pages 默认构建        | 现代 Jekyll 已到 4.4.1（2025-01-29 发布后未再发版）                                              |
| 主题骨架 | Jekyll Bootstrap 0.3.0 + Bootstrap 3 主题             | `_includes/JB/*`、`_includes/themes/bootstrap-3/*`、`_includes/themes/twitter/*` 大量遗留 |
| 模板语言 | Liquid                                              | 仅布局与主题里使用；文章内使用 `{% highlight %}`、`{% raw %}`                                       |
| 插件   | `_plugins/debug.rb`（调试过滤器）、`jekyll-sitemap`         | 无其他自定义 Ruby 逻辑                                                                      |
| 前端资源 | Bootstrap 3、jQuery 1.10.2、Glyphicons、自写 `style.css` | 全部随翻新废弃                                                                             |
| 评论   | Disqus（shortname `HsYeahsBlog`）                     | 建议评估是否保留（见 §9）                                                                      |
| 统计   | Google Analytics **UA-50331852-1**                  | Universal Analytics 已停止处理数据，必须移除或换 GA4 / 隐私友好方案                                     |
| 站内搜索 | Swiftype（`_includes/Swiftype.html`）+ Google 自定义搜索   | 服务均已过时/失效，建议换 Pagefind 静态搜索                                                         |
| 订阅   | `atom.xml`、`rss.xml`                                | 保留路径，避免老订阅源失效                                                                       |
| 其他   | `keybase.txt`（域名验证文件）、`pygments.css`、`404.html`     | `keybase.txt` 需保留在站点根路径                                                             |

### 1.2 内容资产清单

| 项目             | 数量 / 范围                                                                                            | 说明                                                                                                                                                                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文章             | **29 篇**，2014-04-24 ~ 2015-06-17                                                                   | 全部为 `.md`，约 105 KB、3,186 行                                                                                                                                                                                                                                             |
| 代码高亮块          | 22 处 `{% highlight LANG %}…{% endhighlight %}`                                                     | 主要是 C++、Bash 等，需转为围栏代码块                                                                                                                                                                                                                                                |
| `{% raw %}` 包裹 | 4 处                                                                                                | 文章内用来演示 Liquid 语法，去掉标签即可                                                                                                                                                                                                                                               |
| 缩进代码块          | 26 篇含 Tab 缩进代码                                                                                     | 无围栏代码块；CommonMark 下仍能识别，但需逐篇核对                                                                                                                                                                                                                                         |
| 表格 / 脚注 / MDX  | 无 Markdown 表格                                                                                      | 迁移无障碍                                                                                                                                                                                                                                                                  |
| 分类             | 26 篇有有效分类，**3 篇无分类**                                                                               | 按线上 URL 统计：`ACM` 17 篇直接位于 `/acm/`，另有 4 篇位于 `/acm/{dp,dfs,贪心,博弈}/` 子分类（`[ACM, DP, 区间DP]` 这类多级分类会展开成嵌套路径）；`Jekyll` 3、`OS X` 1、`日常` 1；无分类 3 篇：`Hello-World`、`Added-Google-Advanced-Search-for-Site-Search`、`Change-Site-Search-to-Swiftype`（其中最后一篇是 `categories: []` 空数组） |
| 标签             | 25 篇用 `tag:`，3 篇用 `tags:`，1 篇无                                                                     | **键名不统一**，部分值含 `.bash_profile`、`C++` 等                                                                                                                                                                                                                                 |
| 图片             | `assets/images/posts/` 下 10 个文件                                                                    | 文件名含空格与中文（如 `OS X Bash Configuration - Screenshot.png`、`骰神秘笈-1.png`）；文章内全部用绝对路径 `/assets/images/posts/...` 引用                                                                                                                                                          |
| 独立页面           | `index.md`、`archive.html`、`categories.html`、`tags.html`、`pages.html`、`404.html`、`History.markdown` | 均依赖 JB 的 include 助手，需重做；`History.markdown` 是 Jekyll Bootstrap 的更新日志，被意外渲染成 `/History` 页面，属于应清理内容                                                                                                                                                                       |
| 其他线上文件         | `/robots.txt`、`/sitemap.xml`、`/rss.xml`、`/atom.xml`、`/keybase.txt`                                 | 均已实测返回 200；`robots.txt` 与 sitemap 内仍是 `http://`，新站统一为 `https://`                                                                                                                                                                                                       |

### 1.3 当前 URL 规则（2026-12-26 线上实测）

```yaml
permalink: /:categories/:year/:month/:day/:title
```

实测结论（全部以线上 `sitemap.xml` + `curl` 状态码验证，完整清单见 `docs/url-map.csv`）：

| 规则               | 实测结果                                                                                                      | 示例                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 分类段转小写           | `Jekyll` → `jekyll`，`OS X` → `os x`，`区间DP` → `区间dp`                                                       | `/jekyll/2014/04/25/Jekyll-Intro`                      |
| 多级分类嵌套展开         | 按 `categories` 数组顺序逐级成路径                                                                                  | `[ACM, DP, 区间DP]` → `/acm/dp/区间dp/2014/05/13/NYOJ-737` |
| slug **保留原始大小写** | `Hello-World`、`HDOJ-1016`、`01-WikiOI-1098` 均未被转小写                                                         | `/2014/04/24/Hello-World`                              |
| 无分类则省略分类段        | 3 篇文章形如 `/y/m/d/slug`，可直接沿用，无需跳转                                                                          | `/2015/02/27/Change-Site-Search-to-Swiftype`           |
| **无尾部斜杠、无扩展名**   | 加尾斜杠或改成小写均 **404**（实测 `/acm/dfs/2014/05/19/HDOJ-1016/` 与全小写版本均 404）                                       | `/acm/dfs/2014/05/19/HDOJ-1016`                        |
| 空格与中文百分号编码       | `os x` → `os%20x`；中文 slug 与分类按 UTF-8 编码                                                                   | `/os%20x/2014/05/02/OS-X-Bash-Configuration`           |
| 非文章页双形态可访问       | `/archive` 与 `/archive.html` 均 200（Pages 对 `.html` 的扩展名缺省兼容），`/categories`、`/tags`、`/pages`、`/History` 同理 | `/archive`、`/archive.html`                             |
| Feed / 其他        | `/rss.xml`、`/atom.xml`、`/sitemap.xml`、`/robots.txt`、`/keybase.txt` 均 200                                  | `rss.xml` 为 RSS 2.0                                    |

**对迁移的直接影响**：新站必须输出 `路径.html`（而不是 `路径/index.html`）才能让旧的无尾斜杠 URL 继续 200，详见 §4.3。**禁止依赖框架自动 slugify 生成路由**（会改变大小写与中文 slug），路由一律以显式旧路径为准。

### 1.4 历史包袱（翻新时直接清理）

1. Jekyll Bootstrap 的 `JB/*` 助手与两套主题目录（bootstrap-3、twitter）。
2. Bootstrap 3 / jQuery 1.10.2 / Glyphicons 字体文件。
3. 已失效的 Google UA 统计、Swiftype 与 Google 自定义搜索代码。
4. 模板里硬编码的 `http://` 与 `html lang="en"`（站点实际为中文，应为 `zh-CN`）。
5. `_config.yml` 中 `gems:` 写法（Jekyll 4 已改为 `plugins:`）、`excerpt_separator: ""` 等历史遗留。

---

## 2. 框架调研（2026-12）

> 数据来自公开检索：GitHub 数据为 2026-12-03 前后读数，站点占比为 webatla 2026-12-20 口径，第三方统计仅作趋势参考。

### 2.1 流行度与趋势

| 框架        | GitHub Stars | 最新版本（日期）                    | 静态站占比（webatla） | 趋势                           |
| --------- | ------------ | --------------------------- | -------------- | ---------------------------- |
| Next.js   | 143.9k       | v16.5.0（2026-12-02）         | 62.9%          | 存量最大，应用框架属性强                 |
| Hugo      | 90.6k        | v0.171.0（2026-11-30）        | 3.2%           | 稳定增长，构建速度第一                  |
| Astro     | 64.4k        | 7.5.2（2026-12-15）           | 19.8%          | **增速最快**，2026-01 站点数超过 Hugo  |
| Jekyll    | 51.8k        | v4.4.1（2025-01-29）          | 1.3%           | 发版停滞，站点数微降                   |
| Eleventy  | 20.1k        | v3.1.8（2026-11-03）          | —              | 稳定，仓库已更名 `11ty/buildawesome` |
| VitePress | 18.5k        | v2.0.0-alpha.21（2026-10-25） | —              | 文档站专用，2.0 仍在 alpha           |

其他关键事实：

- Cloudflare 于 2026-01 收购 Astro 运营实体，Astro 保持 MIT 协议与公开治理，仍可部署到任意静态主机。
- Gatsby 已进入维护模式，不纳入候选。
- Jekyll 仍是 GitHub Pages 的默认构建器，这是它仅剩的护城河；一旦迁移，需要用 GitHub Actions 构建并发布。

### 2.2 候选框架对比（按本博客场景）

| 维度                   | Astro 7.x                       | Eleventy 3.x                | Hugo 0.171        | Next.js 16       | VitePress 2 alpha   |
| -------------------- | ------------------------------- | --------------------------- | ----------------- | ---------------- | ------------------- |
| 语言 / 工具链             | Node + TS，组件化（`.astro`）         | Node，纯模板（Liquid/Nunjucks/…） | Go 单二进制           | Node + React     | Node + Vue          |
| 首屏 JS                | 默认 0 KB（按需加岛）                   | 默认 0 KB                     | 默认 0 KB           | 静态页也带 React 运行时  | Vue 运行时             |
| 内容组织                 | Content Collections + Schema 校验 | 目录 + 模板                     | 目录 + front matter | App Router / MDX | Markdown + 配置       |
| 语法高亮                 | 内置 Shiki（构建期）                   | 插件                          | 内置 Chroma         | 需配置              | 内置 Shiki            |
| RSS / Sitemap / 图片优化 | 内置或官方集成                         | 需装插件                        | 内置                | 需配置              | Sitemap 需插件，RSS 无内置 |
| 模板迁移成本               | 重写模板（旧模板本就要全部换掉）                | 最低（Liquid 可复用）              | 高（Go 模板）          | 高                | 中                   |
| 自定义 UI 自由度           | 极高（组件 + 任意 CSS）                 | 极高                          | 高（受主题/模板约束）       | 高但重              | 中（受默认主题约束）          |
| 构建速度（本博客 29 篇）       | 数秒                              | 数秒                          | < 1 秒             | 数十秒              | 数秒                  |
| 版本节奏风险               | 大版本迭代快（已 7.x）                   | 温和                          | 0.x 但周更，偶有废弃      | 快                | 2.0 仍是 alpha        |
| 适合本博客                | **是**                           | 是（保守方案）                     | 可用但没必要            | 过重               | 不匹配（非文档站）           |

### 2.3 为什么推荐 Astro

1. **内容层最省心**：29 篇文章放进 `src/content/posts/`，用 Zod schema 强制 `title / date / categories / tags` 格式，顺手解决现在 `tag` 与 `tags` 混用、三篇文章无有效分类的问题。
2. **默认零 JS，动效按需加载**：整站只需加载一个几 KB 的导航控制器（§6.7），文章页不背任何框架运行时，正好符合 Windows Phone「快、轻」的气质。
3. **原本要自己拼的东西都内置了**：Shiki 高亮（替代 Pygments/Rouge，22 处 highlight 块转围栏代码块即可）、`@astrojs/rss`、`@astrojs/sitemap`、图片优化、静态重定向。
4. **生态与维护状态最好**：官方提供 Jekyll 迁移指引；社区活跃、发版频繁；Cloudflare 背书但保持 MIT 且不锁定部署平台。
5. **UI 完全自由**：Windows Phone 这种强风格、非主流的设计，只有组件级控制才能做到位，不适合套现成博客主题。

代价：需要维护 Node 工具链；大版本升级较快（锁定版本、用 Renovate 之类跟进即可）。

### 2.4 什么情况下改选别的

| 如果你更看重…                      | 选择                                                              |
| ---------------------------- | --------------------------------------------------------------- |
| 尽量少改模板、保留 Liquid 思路、最小心智负担   | **Eleventy**（官方有 Jekyll 迁移教程，Liquid 同源；`switch-to-11ty` 可半自动迁移） |
| 完全不想碰 Node、追求极致构建速度、未来可能写几千篇 | **Hugo**（代价：Go 模板学习曲线、0.x 版本废弃较频繁）                              |
| 以后要把博客和应用/交互功能放一起、且熟悉 React  | Next.js（对当前 29 篇属于过度设计）                                         |

> 说明：无论选 Astro、Eleventy 还是 Hugo，**Windows Phone 动效层都用同一套原生 TS 控制器**，不绑定框架，所以框架决策不会锁死动效方案。

---

## 3. 目标架构

```mermaid
flowchart LR
  subgraph Repo["GitHub 仓库 Hs-Yeah/hs-yeah.github.com"]
    C["src/content/posts/*.md<br/>29 篇（正文不动）"] --> A["Astro 构建<br/>Content Collections + Shiki"]
    L["src/layouts + src/components<br/>WP 风格 UI"] --> A
    S["src/styles<br/>设计令牌 / 主题 / 强调色"] --> A
    M["src/scripts/navigation.ts<br/>转场控制器（原生 TS）"] --> A
    P["public/<br/>图片 / keybase.txt / favicon"] --> A
  end
  A --> D["dist/ 静态 HTML + CSS + JS"]
  D --> GH["GitHub Actions<br/>upload-pages-artifact + deploy-pages"]
  GH --> WEB["GitHub Pages<br/>hs-yeah.github.io"]
```

规划中的目录结构（实施阶段再落地）：

```text
/
├─ astro.config.mjs            # site、集成、重定向
├─ src/
│  ├─ content.config.ts        # 文章集合 schema（title/date/categories/tags/slug）
│  ├─ content/posts/*.md       # 迁移后的 29 篇文章（从 _posts/ 来）
│  ├─ layouts/
│  │  ├─ BaseLayout.astro      # html 骨架、主题防闪烁内联脚本、应用栏
│  │  └─ PostLayout.astro
│  ├─ components/              # Tile、AppBar、Pivot、JumpList、Toc、ThemeSwitcher…
│  ├─ pages/
│  │  ├─ index.astro           # 开始屏幕（磁贴）
│  │  ├─ posts/[...slug].astro # 文章页（含旧 URL 兼容，见 §4.3）
│  │  ├─ archive.astro / categories/ / tags/ / search.astro / about.astro
│  │  ├─ 404.astro
│  │  ├─ rss.xml.ts / atom.xml.ts / sitemap 集成
│  │  └─ legacy/[...path].astro # 旧非文章页的跳转页（按需）
│  ├─ styles/                  # tokens.css / base.css / themes.css / motion.css
│  └─ scripts/                 # navigation.ts / tilt.ts / theme.ts / search.ts
├─ public/
│  ├─ assets/images/posts/*    # 图片原路径保留，避免改文章引用
│  ├─ keybase.txt
│  └─ favicon / icons
├─ docs/                       # 方案与迁移记录（本文件）
├─ .github/workflows/deploy.yml
└─ legacy/                     # 旧 Jekyll 文件在切换前不删；切换时整体删除，历史留在 git
```

---

## 4. 迁移方案

### 4.1 迁移原则

1. **正文不改写**：29 篇文章内容原样保留，只做语法层机械转换；不做「顺手润色」。
2. **URL 不断**：文章 URL 1:1 保留；非文章页做跳转页；图片路径不变。
3. **先备份再切换**：切换前打 tag `legacy-jekyll-2015`，保留完整旧站可一键回滚。
4. **新旧并行验证**：在 `rebuild/astro` 分支开发，`master` 旧站保持在线，全部验收通过后再合并切换。
5. **每步可验证**：URL 清单、构建产物、旧链接状态码、Feed 有效性都有脚本或清单核对。


### 4.2 分阶段步骤

```mermaid
flowchart TD
  P0["阶段 0：决策与备份<br/>确认 §9 选项 · 打 tag · 抓取线上 URL 清单"] --> P1
  P1["阶段 1：内容迁移<br/>front matter 规范化 · highlight/raw 转换 · 图片与 keybase.txt 搬迁"] --> P2
  P2["阶段 2：新站骨架<br/>Astro + 布局 + 路由 + URL 对齐（先不追求好看）"] --> P3
  P3["阶段 3：WP 视觉系统<br/>设计令牌 · 主题/强调色 · 首页磁贴 · 列表 · 文章页 · 应用栏 · 搜索"] --> P4
  P4["阶段 4：动效层<br/>导航控制器 · Turnstile · Tilt · Slide · 降级与无障碍"] --> P5
  P5["阶段 5：收尾与上线<br/>SEO/性能/无障碍检查 · Actions · 切换 · 旧链接回归"] --> P6
  P6["阶段 6（可选）：增强<br/>Continuum 共享元素 · 评论 · 统计 · 图片优化"]
```

#### 阶段 0：决策与备份

- 确认 §9 的选项（框架、URL、默认强调色、评论、统计等）。
- 旧站打 tag：`git tag legacy-jekyll-2015 && git push origin legacy-jekyll-2015`。
- **旧 URL 清单已产出**：`docs/url-map.csv`（2026-12-26 线上 `sitemap.xml` 快照 + 逐条状态码核验），共 35 条（29 篇文章 + 6 个页面），含 `old_url / path / type / source_file / title / new_site_handling`。阶段 0 只需复核这份清单，必要时用 Docker 跑旧版 Jekyll 本地构建交叉验证产物路径。
- **验收**：清单覆盖 29 篇文章 + 6 个页面；额外确认 `/rss.xml`、`/atom.xml`、`/sitemap.xml`、`/robots.txt`、`/keybase.txt`、`/404.html` 及 10 张文章图（另有 1 张背景图，见下）。

#### 阶段 1：内容迁移

一次性 Node 脚本（放 `scripts/migrate-content.mjs`，运行后不入运行链路）完成：

| 转换项 | 规则 |
|---|---|
| 文件名 | 保持 `YYYY-MM-DD-slug.md` 结构（Astro 内容集合不强制日期前缀，但保留便于追溯；`slug` 显式写入 front matter，避免 URL 变化） |
| `date` | 从文件名解析，写入 front matter 为 `YYYY-MM-DD` |
| `title` | 原样保留（含中文、标点） |
| `categories` | 统一为数组；`categories: []` 与缺失统一为 `[]`（界面显示「未分类」，**不强行塞入分类**，否则 URL 会变）；旧路径中无分类的 3 篇保持 `/y/m/d/slug` |
| `tag` / `tags` | 统一为 `tags: []`；去除首尾空格；保留 `C++`、`.bash_profile` 等原值（只在生成标签页 URL 时 slugify） |
| `layout: post` | 删除（由内容集合默认布局接管） |
| `{% highlight LANG %}` … `{% endhighlight %}` | 22 处转为 ```` ```LANG ```` 围栏代码块；语言名规范化（`C++` → `cpp`，其余按 Shiki 支持列表映射） |
| `{% raw %}` / `{% endraw %}` | 去掉标签，保留内部文本；`2014-04-25-Liquid-Exception…` 中内联代码里的 highlight 字样需人工复核 |
| Tab 缩进代码块 | 暂不批量改；构建后逐篇核对渲染结果（CommonMark 支持 4 空格/Tab 缩进代码块） |
| 图片 | `assets/images/posts/*` 原样复制到 `public/assets/images/posts/*`，**路径和文件名都不变**（含空格与中文）；文章内引用无需修改。`assets/images/backgrounds/up_arrow.png` 若确认未被引用则丢弃 |
| `keybase.txt` | 复制到 `public/keybase.txt`，上线后验证 `https://hs-yeah.github.io/keybase.txt` 可访问 |
| 其他 | `History.markdown`、`changelog.md`、`README.md`、`Rakefile`、`LICENSE` 等不进入站点（`LICENSE` 留在仓库根） |

**验收**：

- 29 篇全部通过 schema 校验；`tag/tags`、`categories` 无缺失或类型错误。
- 全文搜索不再出现 `{% highlight`、`{% raw`、`{% endraw`（`Jekyll-Escape-Character`、`Liquid-Exception` 两篇教学示例中的转义文本除外，需人工确认显示正确）。
- 每篇至少渲染出一处代码块或按原文无代码块；随机抽 5 篇对照旧站截图。

#### 阶段 2：新站骨架与 URL 对齐

- 初始化 Astro 项目，接入 `@astrojs/sitemap`、RSS；配置 `site: "https://hs-yeah.github.io"`。
- **URL 输出形态（关键，见 §4.3）**：设置 `build.format: 'file'`（输出 `路径.html` 而非 `路径/index.html`）+ `trailingSlash: 'never'`，内部链接一律使用无尾斜杠、无扩展名形态；文章路由用显式旧路径（`slug` 保留原大小写，禁止自动 slugify/转小写）。
- 先做最朴素的布局，把「首页 / 文章 / 归档 / 分类 / 标签 / 搜索 / 404 / Feed / sitemap」全部跑通，**此阶段不追求视觉**。
- 按 §4.3 落实旧 URL 兼容：构建 `dist/` 后用脚本对照 `docs/url-map.csv` 逐条检查产物文件是否存在（`dist/<path>.html`）；部署到预览后再用 `curl` 逐条验证 200 且无重定向。

**验收**：`docs/url-map.csv` 中 29 条文章 `path` 全部对应 `dist/<path>.html`；页面 `lang="zh-CN"`、canonical 正确；Feed XML 可被解析；线上抽查含中文/空格/大小写/无分类四类 URL 各至少 1 条均 200。

#### 阶段 3：Windows Phone 视觉系统

- 落地 §5 设计令牌与组件：主题（深/浅）、20 色强调色切换、首页开始屏幕、Pivot 列表页、Jump List 归档、文章阅读页、底部应用栏、搜索页、404。
- 接入 Pagefind 静态搜索；替换失效的 Swiftype / Google CSE。
- 代码高亮用 Shiki，按 §5.6 定制配色，不使用默认圆角卡片风。

**验收**：对照 §8 设计验收清单逐项打勾；桌面 1440 / 平板 768 / 手机 390 三档宽度无横向溢出。

#### 阶段 4：动效层

- 实现 §6.7 导航控制器与 Turnstile 转场，外加 Tilt、Slide 面板、磁贴翻转、首次进入的磁贴 stagger 动画。
- 降级：无 JS、`prefers-reduced-motion`、fetch 失败、跨站链接、新标签页、锚点、浏览器前进后退、快速连点、iOS 边缘返回手势。

**验收**：见 §6.9 动效验收清单；中端安卓真机（或 Chrome DevTools 4x CPU 降速）下转场无明显掉帧。

#### 阶段 5：收尾与上线

- SEO：每篇 `BlogPosting` JSON-LD、OG/Twitter 卡片、canonical、sitemap、robots.txt；旧非文章页跳转页带 `rel="canonical"` 指向新页。
- 性能：Lighthouse 移动端目标 Performance ≥ 95、Accessibility ≥ 95、SEO 100（以实际为准，至少全部 ≥ 90）。
- CI：`.github/workflows/deploy.yml` 在 push `master` 时构建并部署；仓库 Settings → Pages → Source 改为 **GitHub Actions**。
- 切换顺序：
  1. 在 `rebuild/astro` 分支完成并本地预览确认；
  2. 合并到 `master`（旧 Jekyll 文件在同一提交中移除，历史由 tag 保留）；
  3. 观察 Actions 构建与部署成功；
  4. 回归（以 `docs/url-map.csv` 为清单）：
     - 29 条文章旧 URL 全部 `curl -s -o /dev/null -w "%{http_code}"` 为 200 且无重定向，重点覆盖：中文分类+中文 slug（`/acm/dp/区间dp/2014/05/13/NYOJ-737`、`/acm/贪心/2014/05/20/01-WikiOI-1098`）、含空格分类（`/os%20x/2014/05/02/OS-X-Bash-Configuration`）、大写 slug（`/acm/dfs/2014/05/19/HDOJ-1016`）、无分类（`/2014/04/24/Hello-World`）；
     - 加尾斜杠的旧 URL 不应成为 canonical（应 404 或跳到无斜杠版本，二选一，需与清单预期一致）；
     - `/archive`、`/archive.html`、`/categories`、`/tags` 可达；`/pages`、`/History` 跳到新地址；
     - `/rss.xml`、`/atom.xml`、`/sitemap.xml`、`/robots.txt`、`/keybase.txt` 可达且 sitemap 内均为 `https://`；
     - 站内搜索可用、Feed 校验通过、`/404.html` 生效；
  5. 在 Google Search Console 提交新 sitemap（若有使用）。
- 回滚：若上线异常，将 Pages Source 切回分支（`legacy-jekyll-2015` 或回退提交），分钟级恢复。

#### 阶段 6（可选增强）

| 项 | 说明 | 优先级 |
|---|---|---|
| Continuum 共享元素转场 | 磁贴/列表项「飞入」文章页，WP 最有辨识度的动效；实现复杂度和风险最高 | 中 |
| 评论 | 旧 Disqus 换为 giscus（GitHub Discussions，无后端，适合公开仓库）；或直接关闭 | 待定 |
| 统计 | 换 GA4 或 Cloudflare Web Analytics / Umami 等轻量方案；移除旧 UA 代码 | 待定 |
| 图片优化 | 把文章图接入 Astro `<Image>`（需改写 9 处引用，处理中文/空格文件名） | 低 |
| 更多 WP 细节 | 锁屏式 404、动态磁贴式「随机文章」、PWA manifest、主题色随系统 | 低 |

### 4.3 URL 与重定向策略

GitHub Pages 是纯静态托管，**不能配置 301 规则**。但实测发现旧站 URL 有固定形态（大小写敏感、无尾斜杠、无扩展名，见 §1.3），只要新站按同样形态输出文件，**29 篇文章的 URL 可以 100% 原样保留，不需要任何跳转页**。

**核心机制**：新站设置 `build.format: 'file'`，让每个路由输出为 `dist/<path>.html`。GitHub Pages 对 `.html` 文件同时支持两种访问方式：

- 无扩展名：`/acm/dfs/2014/05/19/HDOJ-1016` → 命中 `.../HDOJ-1016.html`（与旧站一致，实测 `/archive` 对 `archive.html` 即为此行为）；
- 带扩展名：`/acm/dfs/2014/05/19/HDOJ-1016.html` → 同样 200（旧站无此形态，属于额外兼容，无害）。

反之，如果沿用 Astro 默认的 `build.format: 'directory'`（输出 `路径/index.html`），GitHub Pages 会把 `/HDOJ-1016` 301 到 `/HDOJ-1016/`，所有文章 URL 都会多出尾斜杠，且旧的 `/HDOJ-1016/` 以外形态全部失效——**不可采用**。

| 类型 | 线上实测旧 URL | 新站方案 | 处理方式 |
|---|---|---|---|
| 文章（26 篇有分类） | `/{cats}/{y}/{m}/{d}/{slug}`，分类小写、slug 保留大小写 | **完全相同路径** | 路由显式使用旧路径（`slug` 原样保留）；`build.format: 'file'` 输出 `dist/<path>.html`；逐条对照 `url-map.csv` |
| 文章（3 篇无分类） | `/2014/04/24/Hello-World`、`/2014/05/18/Added-Google-Advanced-Search-for-Site-Search`、`/2015/02/27/Change-Site-Search-to-Swiftype` | **完全相同路径**（无分类段） | 路由由 `categories` 为空时省略分类段；无需跳转 |
| 归档 | `/archive` 与 `/archive.html` 均 200 | `/archive.html`（同时兼容 `/archive`） | 输出 `archive.html`，两形态自动可用 |
| 分类 | `/categories`、`/categories.html` | 同上 | 输出 `categories.html` |
| 标签 | `/tags`、`/tags.html` | 同上 | 输出 `tags.html` |
| 页面列表 | `/pages`、`/pages.html` | 废弃，内容并入首页/`/about` | 输出 `pages.html` 跳转页到 `/about`（旧链接不 404） |
| 站点历史 | `/History`（`History.markdown` 被意外渲染） | 废弃 | 输出 `History.html` 跳转页到 `/about` 或首页（不保留 JB 更新日志内容） |
| 首页 | `/` | `/` | 重做为开始屏幕 |
| Feed | `/rss.xml`、`/atom.xml` | 同路径 | 直接生成（`rss.xml` 为 RSS 2.0；`atom.xml` 生成 Atom 或跳转） |
| Sitemap | `/sitemap.xml` | `/sitemap.xml` | 若集成默认输出 `sitemap-index.xml`，则额外输出合并后的 `/sitemap.xml` |
| Robots | `/robots.txt`（指向 `http://` sitemap） | 同路径，改 `https://` | 直接生成 |
| 图片 | `/assets/images/posts/...`（含空格、中文） | 不变 | 原样复制到 `public/assets/images/posts/` |
| 404 | `/404.html` | 重做 | 输出 `404.html`（Pages 自动使用） |

**实现要点（阶段 2 落地时逐条核对）**：

1. **slug 原样保留**：`Hello-World`、`Jekyll-Intro`、`HDOJ-1016`、`01-WikiOI-1098`、`信使`、`骰神秘笈` 都不能被框架转小写或去除中文；在 front matter 写入显式 `slug` 或 `legacyPath`（直接存 `url-map.csv` 中的 `path`），路由只读取该字段。
2. **分类路径规则**：分类转小写（`Jekyll`→`jekyll`，`OS X`→`os x`，`区间DP`→`区间dp`），多级分类用 `/` 连接，生成 URL 时对每段做 `encodeURIComponent`（空格 → `%20`，中文 → UTF-8 百分号编码），输出文件名时用解码后的原始字符串。
3. **内部链接形态统一**：站内所有 `<a href>` 使用无扩展名、无尾斜杠路径（如 `/archive`、`/acm/dfs/2014/05/19/HDOJ-1016`），与旧 URL 形态一致；导航控制器（§6.7）也按此形态匹配缓存键。
4. **跳转页模板**（仅 `/pages`、`/History` 需要）：`<meta http-equiv="refresh" content="0; url=目标">` + `<link rel="canonical" href="目标">` + 可点击兜底链接 + `<meta name="robots" content="noindex">`。
5. **尾部斜杠**：`trailingSlash: 'never'`，不生成 `路径/index.html`；旧 URL 加尾斜杠时 Pages 返回 404，与旧站行为一致（实测旧站加尾斜杠也是 404），无需额外处理。
6. **上线后验证**：对 `url-map.csv` 全部 29 条文章 URL 执行 `curl -s -o /dev/null -w "%{http_code} %{redirect_url}"`，期望 `200` 且无重定向；至少人工抽查中文分类、空格分类、大写 slug、无分类各 1 条。
7. **风险与兜底**：如果实测发现 Pages 对某些形态（如无扩展名命中 `.html`）行为不符预期，兜底方案是在构建后脚本里把 `dist/<path>.html` 复制为无扩展名的 `dist/<path>`（保留原文件），两种形态同时存在，必有一条命中；该脚本仅在验证失败时启用。
8. 若最终决定改用全新简洁 URL（如 `/posts/{slug}/`），则 29 篇文章全部走跳转页方案并在 `url-map.csv` 登记——可行，但会损失旧链接权重且增加 29 个跳转页，**默认不采用**。

### 4.4 功能对照表

| 旧站功能 | 新站方案 |
|---|---|
| 首页文章摘要列表 | 开始屏幕（Live Tiles）→ 最新文章列表 |
| 文章页（Bootstrap 容器 + Disqus + 上下篇） | WP 阅读页：大字标题、正文、代码块、上下篇（按时间）、底部应用栏 |
| 归档 `/archive`、`/archive.html` | `/archive`（Jump List 按年分组），`archive.html` 自动兼容 |
| 分类 `/categories`、`/categories.html` | `/categories`：分类磁贴/列表 → 分类文章页 |
| 标签 `/tags`、`/tags.html` | `/tags`：标签索引 + 标签文章页 |
| 页面列表 `/pages`、`/pages.html` | 废弃，并入 `/about`（旧地址跳转页） |
| 站点历史 `/History` | 废弃（JB 更新日志，非博客内容），旧地址跳转页 |
| 站内搜索（Swiftype / Google CSE） | Pagefind 静态全文搜索（构建期生成索引，无后端，支持中文分词） |
| Disqus 评论 | 待定：giscus 或移除 |
| Google UA 统计 | 移除；待定是否接 GA4 / 轻量统计 |
| Atom / RSS | 保留 `/rss.xml`、`/atom.xml` |
| Sitemap | 保留 `/sitemap.xml` |
| Pygments 高亮 | Shiki（构建期高亮，无客户端 JS） |
| `404.html` | WP 风格 404：找不到页面 + 返回开始屏幕磁贴 |
| `keybase.txt` | 原样保留在根路径 |

---

## 5. Windows Phone 视觉设计规范

> 定位：不是「加个蓝色主题」，而是把 WP7/WP8 的 **Metro / Modern UI** 设计语言完整落到博客上：内容优先、纯排版层级、强调色、磁贴、应用栏、方向性转场。
> 来源：微软 Windows Phone 设计与交互指南、WinJS 动画库、Windows Phone Toolkit 及社区对 WP 8.1 XAML 实现的整理（见 §10）。

### 5.1 设计原则（取舍依据）

1. **Content over chrome**：没有卡片、阴影、渐变、圆角、装饰性插画；层级只靠字号、字重、留白和强调色。
2. **Typographic**：大号细体标题 + 克制正文，句子大小写（中文天然适用），左对齐、不两端对齐。
3. **One accent color**：全站只有一个强调色（用户可切换），只用于磁贴、可操作项、关键标记；大面积底色只有纯黑或纯白。
4. **Fast and fluid**：转场 400 ms 左右完成，全部 2.5D（平面 + 透视旋转，无厚度、无光照）。
5. **Alive**：磁贴会翻面、有按压倾斜反馈，但一切动效可被 `prefers-reduced-motion` 关闭。
6. **Directional**：前进与后退方向相反，让用户始终知道自己在导航栈的哪一层。


### 5.2 色彩令牌

| 令牌 | 深色主题（默认） | 浅色主题 | 用途 |
|---|---|---|---|
| `--bg` | `#000000` | `#FFFFFF` | 页面底色（WP 深色为纯黑，不用深灰） |
| `--fg` | `#FFFFFF` | `#000000` | 主文字 |
| `--fg-subtle` | `rgba(255,255,255,.62)` | `rgba(0,0,0,.60)` | 日期、摘要、次要说明（需满足对比度，见 §7） |
| `--fg-disabled` | `rgba(255,255,255,.35)` | `rgba(0,0,0,.35)` | 禁用态 |
| `--surface` | `#1A1A1A` | `#F2F2F2` | 代码块、输入框等内嵌表面（慎用，保持大面积纯底） |
| `--line` | `rgba(255,255,255,.12)` | `rgba(0,0,0,.12)` | 极细分割线（仅列表分组处） |
| `--accent` | 可切换，默认 `#1BA1E2` Cyan | 同左 | 磁贴、链接、焦点环、进度、选中态 |
| `--on-accent` | 由强调色亮度计算（白或黑） | 同左 | 磁贴/按钮上的文字与图标 |
| `--overlay` | `rgba(0,0,0,.55)` | `rgba(255,255,255,.55)` | Slide 面板遮罩 |

**20 个官方强调色**（WP8 `AccentColors` 值，全不透明）：

| 名称 | Hex | 名称 | Hex | 名称 | Hex | 名称 | Hex |
|---|---|---|---|---|---|---|---|
| Lime | `#A4C400` | Green | `#60A917` | Emerald | `#008A00` | Teal | `#00ABA9` |
| Cyan | `#1BA1E2` | Cobalt | `#0050EF` | Indigo | `#6A00FF` | Violet | `#AA00FF` |
| Pink | `#F472D0` | Magenta | `#D80073` | Crimson | `#A20025` | Red | `#E51400` |
| Orange | `#FA6800` | Amber | `#F0A30A` | Yellow | `#E3C800` | Brown | `#825A2C` |
| Olive | `#6D8764` | Steel | `#647687` | Mauve | `#76608A` | Taupe | `#87794E` |

- 默认建议 **Cyan `#1BA1E2`**（WP 最具代表性的强调色）或 **Cobalt `#0050EF`**（经典 WP7 蓝），待你确认。
- 亮色强调色（Lime、Yellow、Amber、Pink、Teal 等）上的文字用黑色 `#000`，深色强调色上用白色 `#FFF`，按 WCAG 对比度自动选取，不机械照搬白字。
- 强调色作为**正文文字色**时（如链接）需检查与底色的对比度：对不达标的强调色，正文链接改用当前主题前景色 + 下划线，强调色仅用于下划线/标记/磁贴。

### 5.3 字体与字阶

**字体栈**（不下载商业字体，Segoe 系优先走系统字体）：

```css
--font-ui: "Segoe WP", "Segoe UI", "Selawik", "PingFang SC", "Microsoft YaHei",
           "Noto Sans SC", system-ui, -apple-system, sans-serif;
--font-mono: "Cascadia Mono", "Consolas", "SFMono-Regular", "Menlo", monospace;
```

- Windows 用户直接命中系统 Segoe UI（无需下载）；其他平台拉丁字符可回退到 **Selawik**（微软开源、MIT、与 Segoe UI 度量兼容，可自托管 woff2 子集），中文走系统黑体（苹方 / 微软雅黑 / Noto Sans SC）。
- 标题用细体（300），正文 400，强调/按钮 600；不使用斜体（中文斜体观感差），不使用全大写与加宽字距。

**网页化字阶**（参考 WP 的「大标题细体 + 克制正文」思路，按中文阅读调整，非逐值照搬 XAML 资源）：

| 语义 | 桌面 | 移动 | 字重 | 行高 | 用途 |
|---|---|---|---|---|---|
| Display | 72px / 4.5rem | 44px | 300 | 1.05 | 首页「开始」/ 404 大字 |
| H1 | 48px | 34px | 300 | 1.15 | 文章标题、页面大标题 |
| H2 | 32px | 26px | 300 | 1.25 | Pivot 分区标题、列表页标题 |
| H3 | 24px | 21px | 300 | 1.3 | 正文二级标题 |
| H4 | 20px | 18px | 600 | 1.35 | 正文三级标题、列表项标题 |
| Body | 18px | 17px | 400 | 1.8（中文） | 文章正文、摘要 |
| Small | 15px | 14px | 400 | 1.5 | 元信息、日期、说明 |
| Caption | 13px | 12px | 400 | 1.4 | 标签、脚注、状态栏式文字 |

- 正文行宽限制在 `36–42em`（约 680–760px），大屏居中，左对齐；段落间距 `1.25em`；不使用首行缩进。
- 正文最小 17px（移动端），不小于 15px 的任何文字只用于辅助信息。
- 标题层级靠字号和字重，不靠颜色块、边框或底色。

### 5.4 布局与形状

- 8px 基线网格；页面左右留白：移动 20px、平板 32px、桌面 48px；内容最大宽度 1200px（列表）/ 760px（文章）。
- **圆角一律为 0**（磁贴、按钮、输入框、代码块、图片全部直角）。
- **无投影、无渐变、无描边卡片**；分组用留白，必要时用 1px `--line`。
- 图标：自绘 SVG 线性图标，1.5–2px 描边、直角端点；不使用 Glyphicons / Font Awesome / Segoe MDL2（后者非 Web 授权字体）。
- 触控目标：不小于 44×44px（WP 指南建议 9mm 方形触控区），列表项整行可点。

### 5.5 页面与组件设计

#### 5.5.1 全局：应用栏（App Bar）

- 固定在视口**底部**（WP 的标志性位置，桌面端也保留），高 72px（移动端 64px），纯黑/纯白底 + 顶部 1px 分割线，不悬浮、不透明、无圆角。
- 左侧：**返回**（文章/列表子页显示，触发**后退转场**；首页隐藏）。
- 右侧：圆形/线性图标按钮（分享、回到顶部），最右「…」打开 **Slide 上滑菜单**：切换深/浅主题、选择强调色（20 色圆点网格）、RSS、关于。
- 桌面端同时支持浏览器后退、`Alt+←`、文章页左上角一个小号返回箭头，保证可发现性。
- 键盘焦点：2px 强调色 outline，offset 2px。

#### 5.5.2 首页：开始屏幕（Start Screen）

- 顶部：站点名（Segoe 细体大字）+ 一句 tagline「小叶子是大笨蛋」用 `--fg-subtle` 小字，右侧显示当前日期（WP 锁屏/开始屏幕式的日期感，如 `12月26日`）。
- 主体：**磁贴网格**，CSS Grid，桌面 4 列、平板 3 列、手机 2 列，间距 8px，整体左对齐。
  - 磁贴规格：宽磁贴 2×1（比例 2:1）、中磁贴 1×1、小磁贴 1×1 的半格（可选）。
  - 磁贴底色 `--accent`，文字/图标 `--on-accent`；标题左下对齐（WP 磁贴文字位置：左下角），图标居中或右上。
  - 规划磁贴：
    | 磁贴 | 尺寸 | 行为 |
    |---|---|---|
    | 最新文章 | 宽 2×1 | 默认显示「最新文章」+ 最近 1 篇标题；每 6–8 秒 3D 翻面显示最近 3 篇，悬停/聚焦/离开视口暂停 |
    | 文章列表 | 中 1×1 | 进入 `/posts`（Pivot 列表） |
    | 归档 | 中 1×1 | 进入 `/archive` |
    | 分类 | 中 1×1 | 进入 `/categories` |
    | 标签 | 中 1×1 | 进入 `/tags` |
    | 搜索 | 中 1×1 | 进入 `/search` |
    | 关于 | 宽 2×1 或小 | 进入 `/about`（可放站点简介与 RSS 入口） |
- 磁贴按压：**Tilt 倾斜 + 轻微缩小**（§6.5）；键盘聚焦时 outline；磁贴本身是真实 `<a>` 链接。
- 首次进入页面：磁贴自上而下/按序 stagger 33ms 的淡入 + 上移 16px，仅首次会话播放（sessionStorage 标记），回退导航不重播。
- 下方可选一条「最新文章」纯文本列表（无磁贴的降级/补充），保证信息可扫读。

#### 5.5.3 列表页（文章 / 分类 / 标签 / 归档 / 搜索）

- **Pivot 风格页头**：大号细体页面标题（如「文章」），下方一行可横向滑动的 Pivot 标题（如 全部 / 分类 / 标签 / 归档），当前项高亮为强调色，其余 `--fg-subtle`；内容横向 `scroll-snap` 切换，支持键盘左右键与 Tab。移动端可改为顶部下拉/分段控件，避免手势冲突。
- **文章列表项**：整行可点、无卡片边框；左侧为标题（H4，句首大写/原文）与摘要 1–2 行（`--fg-subtle`），右侧或下方为日期（Caption）。按压态：整行底色变为强调色或前景反色（WP 的 pressed 态：文字变强调色/背景反相），不出现水波纹。
- **归档页**：Jump List——年份为强调色方块（56×56，粗体年份），下方按年列出标题 + 日期；顶部可放字母/年份快速跳转索引（移动端隐藏或横向滚动）。
- **分类/标签页**：分类用磁贴或列表；标签用「标签云」变体——按文章数决定字号（15/18/22/26px），全部左对齐、`#` 前缀用强调色，不做随机旋转或彩色。
- 列表进入文章：Turnstile 前进转场。

#### 5.5.4 文章页（阅读页）

- 顶部：返回箭头（小，`--fg-subtle`，hover 变强调色）+ 分类路径（如 `ACM / DP`，Small，强调色，可点）。
- 标题：H1 细体大字；其下元信息行：`2014-05-19 · 约 3 分钟 · 标签：HDOJ, 最短路`（Small，`--fg-subtle`，标签用强调色小字，`#` 前缀）。
- 正文：按 §5.3 排版；标题层级用 H3/H4；段落不缩进；列表用直角方形项目符号（强调色小方块）；引用块左侧 3px 强调色竖条 + 略大字号，不用斜体。
- 图片：`max-width: 100%`，直角，可点击放大（可选 lightbox 用 Slide 上滑进入）；图注用 Caption 居中或左对齐 `--fg-subtle`。
- 代码块：`--surface` 底，直角，1px `--line` 边框；左上角语言标签（Caption，`--fg-subtle`）；右上角「复制」按钮（图标，点击后短暂变强调色对勾）；等宽字体 14–15px，行高 1.6；横向滚动，不自动折行；**行内代码**：`--surface` 底 + 2px 内边距，不用彩色描边。
- 表格（如未来有）：无竖线，仅表头下 1px 强调色/前景线，行间 1px `--line`，数字等宽。
- 文末：分割线 + 「上一篇 / 下一篇」两列大号文字链接（标题 + 方向箭头），点击分别触发前进/后退语义的 Turnstile（上一篇=后退方向，下一篇=前进方向）。
- 滚动进度：可选，用视口顶部 2px 强调色细线，不显示百分比圆环。

#### 5.5.5 搜索页

- WP 风格搜索框：无边框，仅底部 2px 强调色下划线，左侧放大镜图标，占位文字「搜索文章…」；输入即搜（Pagefind，防抖 150ms），结果以列表项呈现并高亮关键词（强调色加粗/底色，不用荧光黄）。
- 空状态：「输入关键词开始搜索」+ 几个热门标签磁贴；无结果：「没有找到相关文章」+ 返回开始屏幕。

#### 5.5.6 404 页

- 超大细体「404」，一句「这个页面不在开始屏幕里」，一个磁贴「回到开始屏幕」；无插画、无幽默配图。

#### 5.5.7 主题与强调色切换

- 深色为默认（贴合 WP 深色主题与博客夜间阅读），浅色可切换；首次访问尊重 `prefers-color-scheme: light`。
- 设置写入 `localStorage`；`<head>` 内联一段极小脚本在首帧前设置 `data-theme` 与 `data-accent`，避免闪烁；`<meta name="theme-color">` 同步。
- 切换主题不触发页面转场，仅 150ms 颜色过渡（`prefers-reduced-motion` 时瞬时）；强调色选择器为 5×4 圆点网格（选中项加 2px 描边 + 对勾），选中后全站即时生效。

### 5.6 代码高亮配色（Shiki 主题）

- 以深色底 `#0D0D0D` / 浅色底 `#F5F5F5` 为基底，保持低饱和，避免彩虹色：关键字用强调色（或与强调色协调的固定色），字符串/数字用暖色与冷色各一，注释用 `--fg-subtle` 斜体可选。
- 提供两套主题（深/浅）随站点主题切换（Shiki 双主题 `themes: { light, dark }` 输出 CSS 变量），强调色变化不影响代码配色，避免阅读干扰。

---

## 6. Windows Phone 转场与动效规范

### 6.1 总原则（来自 WP 动效规范）

1. **先出后进（out, then in）**：离开页先播完 out 动画，新页再播 in；不是交叉淡化同时进行。导航框架统一负责，页面无需自己判断。
2. **方向性**：前进（点进更深一层）与后退（返回上一层）方向镜像，给用户「导航栈」的空间感。
3. **2.5D**：只有平面透视旋转/平移，不渲染厚度、光照、纹理；不要做「3D 卡片翻转带高光」。
4. **缓动决定质感**：进场用对数型（ease-out，不知不觉停下），离场用指数型（ease-in，先绷紧再迅速离开）；大位移用 S 曲线。
5. **转场期间不接受输入**（对应原生 `IsHitTestVisible=false`），并阻止重复触发。
6. **一切可降级**：`prefers-reduced-motion: reduce` 时改为 100ms 内的极简淡入或直接切换。

### 6.2 动效令牌

以 WinJS 3/4（HTML/CSS 实现，最适合 Web 直接复用）为主预设，另附 WP Toolkit 预设供参考：

| 令牌 | 值 | 说明 |
|---|---|---|
| `--dur-turn-out` | `128ms` | Turnstile 离场 |
| `--dur-turn-in` | `300ms` | Turnstile 进场（总计约 428ms） |
| `--ease-turn-out` | `cubic-bezier(.4925,.01,.7675,-.01)` | Turnstile **离场**曲线（加速离开，性质同标准 ease-in） |
| `--ease-turn-in` | `cubic-bezier(.01,.975,.4775,.9775)` | Turnstile **进场**曲线（减速停稳，性质同标准 ease-out） |
| `--perspective` | `600px`（backwardOut 用 `800px`） | 透视距离 |
| `--hinge-x` | `-40px` | 铰链位于视口左缘外 40px、垂直居中（RTL 镜像） |
| `--dur-slide` | `300ms` | Slide 上滑面板 |
| `--dur-press` | `100ms` / 回弹 `150ms` | 按压与 Tilt 回弹 |
| `--dur-tile-flip` | `600ms` | 磁贴翻面 |
| `--stagger` | `33ms` | Feather/磁贴依次入场间隔 |

> 命名说明：令牌按「转场阶段」命名（`turn-out` = 离场，`turn-in` = 进场），避免和 CSS 标准的 `ease-in / ease-out` 语义混淆——两者方向恰好相反。离场曲线前慢后快（指数型 ease-in），进场曲线前快后慢（指数型 ease-out）。落地时一律以数值为准。

**预设 B（Windows Phone Toolkit / WP8.1 XAML，更慢更戏剧，可选）**：

| 实现 | Out | In | 缓动 |
|---|---|---|---|
| WP Toolkit（Silverlight） | 250ms，0° → +50° | 350ms，-80° → 0° | ExponentialEase，指数 6（easeIn / easeOut） |
| WP 8.1 XAML | 128ms | 先隐藏 128ms，再 428ms 入场 | ExponentialEase 6 |
| WinJS 3/4（**采用**） | 128ms，`rotateY(0 → -50deg)`，`perspective(600px)` | 300ms，`rotateY(80deg → 0)`，`perspective(600px)` | 见上表曲线；透明度 in 为 `cubic-bezier(0,2,0,2)`（0→1），out 为 `cubic-bezier(1,-.42,.995,-.425)`（1→0） |

### 6.3 主转场：Turnstile（旋转门）

**前进（Forward）**：

| 阶段 | 旧页（out） | 新页（in） |
|---|---|---|
| 时长 | 128ms | 300ms（out 结束后开始） |
| 旋转 | `rotateY(0deg → -50deg)` | `rotateY(80deg → 0deg)` |
| 透视 | `perspective(600px)` | `perspective(600px)` |
| 透明度 | `1 → 0`（末段快速消失） | `0 → 1`（过冲曲线） |
| 其他 | 不可交互，播完隐藏 | 初始不可交互，播完恢复 |

**后退（Backward）**：整体镜像

| 阶段 | 旧页（out） | 新页（in） |
|---|---|---|
| 时长 | 128ms | 300ms |
| 旋转 | `rotateY(0deg → 80deg)`，`perspective(800px)` | `rotateY(-50deg → 0deg)` |
| 透明度 | `1 → 0` | `0 → 1` |

**CSS 要点（示意，非最终代码）**：

- 转场容器设 `perspective: 600px`；页面层 `transform-origin: -40px 50%`（铰链在视口左缘外 40px、垂直中点），`backface-visibility: hidden`，`will-change: transform, opacity` 仅在转场期间添加。
- 旧页与新页在转场期间叠放在同一容器（`position: fixed/absolute; inset: 0`），页面本身仍可独立滚动；转场时锁定 `overflow` 防止双滚动条。
- 透明度曲线按 WinJS：in 的 opacity 使用 `cubic-bezier(0,2,0,2)`（有回弹感的快速显现），out 的 opacity 使用 `cubic-bezier(1,-.42,.995,-.425)`（临近结束才淡出）。若视觉上过于「闪」，可简化为线性/同曲线，以真机观感为准。
- 使用 Web Animations API 或 CSS 类切换均可；建议 WAAPI（`element.animate`）便于 `Promise.all` 串行与中途取消。

**中断处理**：转场中再次点击/后退 → 立即取消当前动画，旧页直接到终态，新目标从头开始；连续快速点击只保留最后一次导航。


### 6.4 其他动效与使用位置

| 动效 | 规格 | 用在哪里 |
|---|---|---|
| **Slide（上滑）** | 300ms，`translateY(100% → 0)`，进场 ease-out，背景遮罩淡入 150ms | 底部「…」菜单、分享面板、图片放大查看 |
| **Slide（下退）** | 250ms，`translateY(0 → 100%)`，ease-in | 关闭上滑面板 |
| **Continuum（连续）** | 约 267–300ms；被点元素缩放/旋转/平移到新位置，同时新页面放大入场 | **可选**：磁贴/列表项 → 文章页的共享元素转场（阶段 6） |
| **Feather（羽化）** | 元素自顶向下依次翻转，stagger 33ms，缩放 0.5 | 可选：文章正文段落入场（不建议默认开启，易显花哨） |
| **Pivot 切换** | 横向 `scroll-snap` + 200ms ease-out 指示条滑动；页头标题随滚动缩小上移 | 列表页 Pivot 分区、分类切换 |
| **Tilt 按压** | pointerdown：`scale(.985)` + 朝指针方向 `rotateX/rotateY`（最大 ±4°），100ms；pointerup/leave：回弹 150ms ease-out | 首页磁贴、分类磁贴、返回按钮 |
| **列表按压态** | 按下 100ms 内整行反相（强调色底或前景变强调色），抬起恢复 | 文章列表项、归档项、菜单项 |
| **Live Tile 翻转** | 每 6–8s 一次 `rotateY(180deg)` 翻面（600ms，`preserve-3d`），展示下一条最新文章；悬停/聚焦/页面隐藏时暂停 | 首页「最新文章」宽磁贴 |
| **首次入场** | 磁贴淡入 + 上移 16px，stagger 33ms，总计 ≤ 400ms；仅每会话一次 | 首页首次加载（从外部进入） |
| **锚点跳转** | 原生平滑滚动（`scroll-behavior: smooth`，reduced-motion 时自动），不触发页面转场 | 文章目录、脚注 |
| **主题/强调色切换** | 150ms 颜色过渡；强调色圆点选中缩放 1.15 + 对勾 | 应用栏菜单 |

**页面级转场映射表**：

| 从 → 到 | 方向 | 转场 |
|---|---|---|
| 首页磁贴 → 列表/搜索/关于 | 前进 | Turnstile Forward |
| 列表/归档/分类/标签/搜索 → 文章 | 前进 | Turnstile Forward |
| 文章 → 列表（返回按钮/浏览器后退/手势） | 后退 | Turnstile Backward |
| 文章「下一篇」 | 前进 | Turnstile Forward |
| 文章「上一篇」 | 后退 | Turnstile Backward |
| 首页 ↔ 任意（浏览器后退回到首页） | 后退 | Turnstile Backward |
| 列表页内 Pivot 分区切换 | — | 页内 Pivot 滑动，不换页 |
| 打开菜单/分享/图片预览 | — | Slide 上滑/下滑 |
| 页内锚点、主题切换 | — | 无页面转场 |
| 外部链接、新标签页、下载 | — | 浏览器原生整页跳转（不拦截） |

### 6.5 Tilt 按压反馈（细节）

- 指针按下时记录相对元素中心的偏移，换算为 `rotateX(-dy * k)`、`rotateY(dx * k)`，`k` 使边缘最大约 4°；同时 `scale(.985)`、轻微提亮/压暗（不透明度或叠加 4% 前景）。
- 指针抬起/移出/取消：清除旋转，150ms ease-out 回弹；键盘 Space/Enter 按下时只做 `scale(.985)`。
- 仅对 `(hover: hover) and (pointer: fine)` 启用 3D 倾斜；触摸设备只做缩放/按压态，避免与滚动冲突。
- 不使用 `box-shadow` 模拟抬起，WP 的 Tilt 是平面内的透视倾斜。

### 6.6 磁贴翻面

- 单个磁贴内部两层（正面/背面）`backface-visibility: hidden`，容器 `transform-style: preserve-3d`；翻面用 `rotateY(180deg)`，背面预旋转 180°。
- 定时器在 `document.hidden`、`prefers-reduced-motion`、hover/focus-within 时暂停；用户离开页面后清除。
- 翻面内容切换后更新 `aria-label` 或提供可读的静态文本，避免屏幕阅读器读到隐藏面。

### 6.7 导航控制器设计（框架无关）

**目标**：在不引入 SPA 框架的前提下，实现「真静态页面 + 原生般转场」。

```mermaid
sequenceDiagram
  participant U as 用户
  participant C as 导航控制器
  participant F as fetch + DOMParser
  participant H as History API
  participant V as 视图/动画

  U->>C: 点击同源文章链接（前进）
  C->>C: 校验（同源/无修饰键/非锚点/非 _blank…）
  C->>V: 播放旧页 Turnstile Out（128ms），锁定输入
  C->>F: 并行 fetch 目标 HTML（命中内存缓存则跳过）
  F-->>C: HTML → 解析 <main>、<title>、meta、body[data-page]
  C->>V: Out 结束 → 替换 DOM → 播放 Turnstile In（300ms）
  C->>H: pushState({ idx: n+1, scroll: 0 }, url)
  C->>C: 滚动复位、焦点移到 h1、更新 aria-live、触发 page:enter
  U->>C: 浏览器后退（popstate）
  C->>H: 读取 state.idx 判定为后退
  C->>F: 取缓存/重新 fetch 上一页
  C->>V: Turnstile Backward（Out 128ms → In 300ms）
  C->>C: 恢复该历史项记录的 scrollY
```

**核心规则**：

1. **渐进增强**：所有页面都是完整静态 HTML，链接是标准 `<a href>`；脚本未加载/失败时就是普通整页跳转。
2. **拦截条件**：左键单击、无 `Meta/Ctrl/Shift/Alt`、同源、非 `target="_blank"`、无 `download`、非纯 `#hash`、非 `mailto:/tel:/javascript:`、非 `data-no-transition`、非当前 URL；其余交给浏览器。
3. **方向判定**：
   - 普通链接点击 = 前进（`pushState`，`history.state.idx = 当前 idx + 1`）；
   - 页面内返回按钮调用 `history.back()`，由 `popstate` 统一处理为后退；
   - `popstate` 事件本身不带方向，靠 `history.state.idx` 与当前 idx 比较判断前进/后退；首次进入时 `replaceState` 写入 `idx: 0`；
   - 直接打开/刷新带历史 state 缺失的页面时，按整页加载处理，不做动画。
4. **严格先出后进**：`await outAnimation(oldPage)` → 替换 DOM → `inAnimation(newPage)`；fetch 与 out 动画并行，尽量让 fetch 在 128ms 内完成（或用 Speculation Rules / `<link rel="prefetch">` 在悬停时预取）。
5. **DOM 替换范围**：只替换 `<main>`（页面内容）与 `<title>`、`meta[name=description]`、`body` 上的 `data-page` / `data-theme` 等属性；不整页重载，保留应用栏、主题状态与已加载脚本。替换后重新初始化页面级交互（磁贴定时器、搜索、代码复制）——统一监听 `page:enter` 事件。
6. **取消与竞态**：维护 `navToken`；新导航开始时 `AbortController.abort()` 取消旧 fetch、取消旧 WAAPI 动画、清理旧定时器；只允许最后一次导航生效。
7. **缓存**：内存 `Map<url, Document>`（上限 20 条，LRU）保存已访问页面，前进/后退直接命中；页面 HTML 体积小（文章页 < 30KB），成本可忽略。
8. **滚动与焦点**：
   - `history.scrollRestoration = 'manual'`，每个历史项记录 `scrollY`（`history.state.scroll`），后退时恢复、前进时置顶；
   - 转场结束后把焦点移到新页 `<h1 tabindex="-1">`（不抢滚动），并在 `aria-live="polite"` 区域播报「已加载：文章标题」；
   - 仅替换 `<main>` 时需同步更新 `document.title` 与 canonical。
9. **异常与边界**：
   - fetch 返回非 200、网络错误、解析不到 `<main>` → 回退 `location.href = url` 整页跳转；
   - 5xx/离线 → 回退浏览器默认错误页或显示轻量提示；
   - `pageshow` 且 `event.persisted`（bfcache 恢复）→ 重置锁与动画状态；
   - 锚点链接（文章内目录）不拦截，使用原生平滑滚动；
   - iOS Safari 边缘返回手势、Android 系统返回：由浏览器触发 `popstate`，按后退转场处理；如果页面是从外部直接进入且没有应用内历史，`history.back()` 会离开站点，此时返回按钮回退为首页链接。
10. **可访问性**：转场期间 `aria-busy="true"`；`prefers-reduced-motion` 时跳过 3D 动画，仅做 100ms 淡入或直接替换；不自动播放连续动效。
11. **性能**：只动画 `transform` 与 `opacity`；`perspective` 放在容器上；`backface-visibility: hidden`；避免 `filter: blur`、`box-shadow` 动画；转场期间对旧页设 `pointer-events: none`；`will-change` 仅在动画期间设置、结束即移除；目标 60fps，低端机 4x CPU 降速下不出现 > 50ms 长任务。

**与 Astro 的关系**：Astro 自带 `<ClientRouter />`（View Transitions）可做页面过渡、预取与脚本重执行，但方向性 3D「先出后进 + 镜像 Turnstile」仍需自定义动画代码，且与 Astro 运行时耦合。建议**不用 ClientRouter，直接自研控制器**：约 150–250 行原生 TS，零依赖，将来即使换 Eleventy/Hugo 也能原样带走。

### 6.8 降级矩阵

| 条件 | 行为 |
|---|---|
| JS 未加载 / 加载失败 | 普通整页跳转，无动画，所有页面可读 |
| `prefers-reduced-motion: reduce` | 无 3D、无 Tilt、无磁贴翻转；页面切换 ≤100ms 淡入或瞬切 |
| `hover: none` / 触摸设备 | 关闭 3D Tilt，仅保留按压缩放/按压反相 |
| 低端设备 / `navigator.hardwareConcurrency ≤ 4` 或 `deviceMemory ≤ 2`（可选探测） | 可关闭 Tilt 与磁贴自动翻转，保留 Turnstile |
| 打印 | 隐藏应用栏与磁贴装饰，文章纯文本输出 |
| 快速连点 / 转场中操作 | 忽略或取消旧动画，只保留最后一次导航 |

### 6.9 动效验收清单

- [ ] 从列表点进文章：旧页向右后方翻出（128ms）→ 新页从右侧翻入（300ms），两段严格串行，无交叉闪烁。
- [ ] 返回列表：方向完全镜像（旧页向 +80° 翻出，新页从 -50° 翻回）。
- [ ] 浏览器后退/前进、键盘 `Alt+←/→`、页面内返回按钮行为一致；后退恢复滚动位置。
- [ ] 转场中点击无效；快速连续点击不同文章，最终停在最后点击的那篇，无错乱。
- [ ] 打开外部链接、新标签页、锚点、下载链接不触发转场。
- [ ] 禁用 JS 后整站可正常浏览。
- [ ] 开启系统「减少动态效果」后无 3D 旋转，切换迅速。
- [ ] 触摸设备无卡顿的 Tilt；磁贴按压缩放正常。
- [ ] Chrome / Edge / Safari / Firefox 桌面与 iOS Safari、Android Chrome 真机通过。
- [ ] 中端安卓机 4x CPU 降速下转场帧率稳定，无明显长任务。

---

## 7. 无障碍、性能与 SEO

### 7.1 无障碍（目标 WCAG 2.2 AA）

- 正文/背景对比度 ≥ 4.5:1，大号文字 ≥ 3:1；`--fg-subtle` 与各强调色组合需实测，不达标就调透明度。
- 强调色上的文字按亮度自动取黑/白（§5.2）。
- 所有交互元素可键盘到达，`:focus-visible` 有 2px 强调色焦点环；磁贴/列表项是真实 `<a>`，支持 Enter 打开、Shift+F10 等浏览器默认行为。
- 语义结构：每页唯一 `<h1>`、`<main>`、`<nav>`、`<article>`、`<time datetime>`；跳转到正文的 skip link。
- 转场与路由更新时通过 `aria-live` 播报页面标题；`aria-current="page"` 标注当前导航项。
- 动效全部尊重 `prefers-reduced-motion`；不闪烁超过 3 次/秒。
- 触控目标 ≥ 44×44px。

### 7.2 性能预算

| 项 | 预算 |
|---|---|
| 首页 JS（不含 Pagefind 按需块） | ≤ 15 KB gzip（导航控制器 + Tilt + 主题 + 磁贴翻转） |
| 文章页 JS | ≤ 12 KB gzip（无搜索时） |
| CSS | ≤ 25 KB gzip（单文件、无框架） |
| 字体 | 默认 0 字节（系统字体优先）；如自托管 Selawik 拉丁子集 ≤ 2×25 KB woff2，`font-display: swap`，`unicode-range` 限定拉丁字符 |
| 图片 | 文章图 ≤ 9 张，保持原尺寸或转 WebP/AVIF（可选）；LCP 元素不懒加载 |
| Lighthouse 移动端 | Performance / Accessibility / Best Practices / SEO 均 ≥ 90（目标 95+） |
| CLS | < 0.05（磁贴尺寸固定，字体有回退度量） |
| 构建 | 全站构建 < 15s |

### 7.3 SEO

- 静态 HTML、语义化标题、`lang="zh-CN"`；每篇文章 `canonical`、`og:*`、`twitter:card`；`BlogPosting` JSON-LD（headline、datePublished、author、keywords）。
- 保留旧 URL；跳转页 `noindex` + canonical 指向新地址；提交新 sitemap。
- 文章 URL 保持稳定后不随意再改；标签/分类页加 `rel="canonical"` 防止重复内容。
- 修复旧站 `http://` 引用，全部使用 `https://hs-yeah.github.io`。

---

## 8. 设计验收清单（视觉走查）

- [ ] 全站无圆角、无投影、无渐变；大面积底色只有纯黑/纯白。
- [ ] 深/浅主题切换无闪烁；首次访问按系统偏好；20 色强调色全部可选并持久化，刷新不闪回默认。
- [ ] 标题为细体、正文行宽 ≤ 42em、中文行高约 1.8；无斜体、无全大写。
- [ ] 首页磁贴网格在 1440 / 768 / 390 宽度下分别为 4 / 3 / 2 列，磁贴文字左下对齐，宽磁贴 2:1。
- [ ] 磁贴按压有 Tilt + 缩小，键盘聚焦有焦点环。
- [ ] 底部应用栏固定、不透明、无圆角；文章页有返回按钮，首页隐藏；「…」打开上滑菜单。
- [ ] 文章页元信息、代码块（语言标签 + 复制按钮）、引用、列表、图片、上下篇样式符合 §5.5.4。
- [ ] 归档为 Jump List（年份强调色方块）；分类/标签/搜索/404 符合规范。
- [ ] 所有页面在 390px 宽度下无横向滚动（代码块内部滚动除外）。

---

## 9. 决策记录（2026-12-26 已确认）

| # | 问题 | 最初建议 | 最终决策 |
|---|---|---|---|
| 1 | 目标框架 | Astro | **Astro 7**（静态输出，无 SSR 适配器） |
| 2 | 文章 URL | 1:1 保留旧路径 | **改为 `/posts/{y}/{m}/{d}/{slug}/` + 29 个静态跳转页**（旧 `/y/m/d/slug.html` 与带分类前缀的旧路径均 301 式跳转） |
| 3 | 默认主题与强调色 | 深色 + Cyan，允许切换 | **深色 + Cyan `#1BA1E2`**，面板内可切深浅主题与 20 个 WP8 强调色，localStorage 持久化 |
| 4 | 评论 | giscus | **giscus**（配置项在 `src/utils/site.ts`，填 `repoId`/`categoryId` 后自动启用；未填时显示待启用占位） |
| 5 | 统计 | 轻量方案或不装 | **先不装** |
| 6 | 搜索 | Pagefind | **Pagefind**（仅索引 29 篇文章正文） |
| 7 | 部署方式 | GitHub Actions + Pages | **GitHub Actions + Pages**，保留仓库与 `master` 分支，仅把 Pages Source 改为 Actions |
| 8 | 动效范围 | 先核心，Continuum 作为阶段 6 | **全量**：Turnstile、Continuum、Tilt、Slide 面板、磁贴翻面、磁贴入场 stagger |
| 9 | 图片 | 先原路径，后续再优化 | **迁移到 Astro 图片优化**（9 处引用改写为 `src/assets/images/posts/` 下 ASCII 文件名） |

旧站完整保存在轻量 tag `legacy-jekyll-2015`（指向 `efc0dce`，即翻新前最后一次提交），可随时检出或对比。

---

## 10. 实施记录（2026-12-26）

### 10.1 代码结构

```
astro.config.mjs            Astro 配置（site、directory 输出、constrained 图片、Shiki 双主题）
src/content.config.ts       posts 集合 schema（title/date/categories/tags/slug/legacyPath）
src/content/posts/*.md      迁移后的 29 篇文章（由 scripts/migrate-content.mjs 生成）
src/assets/images/posts/    9 张文章图片（ASCII 文件名）
src/utils/site.ts           站点常量、20 个强调色、giscus 配置
src/utils/posts.ts          文章排序/URL/分类树/标签/按年分组
src/layouts/                BaseLayout（head、AppBar、导航脚本）、PostLayout
src/components/             Icon、AppBar、Giscus、PostItem
src/pages/                  首页、/posts/（Pivot）、/posts/[year]/[month]/[day]/[slug]/、
                            /archive/、/categories/、/categories/[...path]/、/tags/、/tags/[tag]/、
                            /search/、/about/、404、rss.xml、atom.xml、sitemap.xml
src/styles/                 tokens.css（令牌/主题/强调色）、base.css、components.css、motion.css
src/scripts/navigation.ts   自研导航控制器（拦截、fetch、History、方向判断、转场）
src/scripts/app.ts          页面初始化（主题/强调色、面板、Tilt、翻面、Pivot、代码块、搜索、giscus）
scripts/migrate-content.mjs 一次性迁移脚本（front matter、标题降级、highlight 转换、图片改写）
scripts/build-redirects.mjs 构建后生成旧路径跳转页（29 篇文章 + 7 个页面别名）
public/                     favicon.svg、robots.txt、keybase.txt
.github/workflows/deploy.yml GitHub Actions 构建并部署到 Pages
```

### 10.2 与方案阶段的差异

- **Astro 7 默认 Markdown 处理器为 Sätteri**，`markdown.rehypePlugins` 不再开箱可用，因此原计划的 rehype 标题降级改在迁移脚本里完成（`shiftHeadings`：`#`→`##`，共 64 处，跳过围栏代码与 `<pre>`）。
- 旧文章里的缩进代码块（Jekyll 时代未写语言）被 Shiki 标为 `plaintext`，共 147 处：对 `plaintext` 不显示语言标签与复制按钮，并改为紧凑样式，避免“样例输入/输出”被当成代码块标题。
- 导航控制器的返回目标属性从 `data-back` 改为 `data-back-to`（放在 `<body>` 上），避免与返回按钮的 `[data-back]` 选择器冲突导致点击页面任意位置触发返回。
- 移除了 `html { scroll-behavior: smooth }`：转场替换内容后 `window.scrollTo(0, 0)` 若被平滑化，新页会在淡入过程中从旧滚动位置滑到顶部，破坏“先出后进”的干净切换。
- Pivot 选中的年份面板记入 `sessionStorage`，从文章后退回 `/posts/` 时保持原年份与滚动位置。

### 10.3 构建与部署

- 本地：`npm ci` → `npm run build` → `npm run preview`（`build` = `astro build && pagefind --site dist && node scripts/build-redirects.mjs`）。
- 产物：`dist/` 共 81 个 Astro 页面 + Pagefind 索引（29 页 / 5729 词）+ 36 个跳转页。
- 部署：推送到 `master` 即触发 `.github/workflows/deploy.yml`，需要用户在仓库 Settings → Pages → Source 选择 **GitHub Actions**。
- 评论：在仓库开启 Discussions，安装 giscus App，到 giscus.app 取得 `repoId` 与 `categoryId` 填入 `src/utils/site.ts`；未填时文章页显示占位说明，不影响其他功能。
- `package-lock.json` 的 `resolved` 已统一为 `https://registry.npmjs.org`，保证 Actions 上 `npm ci` 可用。

### 10.4 实测结论（2026-12-26，Chromium/Edge 无头 + 本地 preview）

| 项目 | 结果 |
|---|---|
| 首页 / 磁贴 / 翻面 / 最近更新 | 7 个磁贴、5 条最近更新正常；翻面 7s 间隔、600ms 动画 |
| Continuum（点击文章列表项） | 旧页 scale(0.94) 淡出 180ms + 飞行块落到文章头，新页 267ms 入场；中间帧截图已确认 |
| Turnstile（磁贴/返回） | 前进 0→-50°(128ms) + 80°→0(300ms)，后退反向；中间帧已确认 |
| 滚动复位 | 修复后转场结束时 `scrollY` 精确为 0 |
| 主题/强调色 | 深浅切换 + 20 色切换、刷新后保持、`meta[name=theme-color]` 同步 |
| Pivot | 年份切换、scroll-snap、指示条、后退恢复年份面板 |
| 代码块 | 21 个 `cpp` 块带语言标签与复制按钮，复制后按钮变“已复制”；147 个 plaintext 块紧凑显示 |
| 图片 | `hdoj-1016` 等 9 张图片输出为带 srcset 的 webp，`width/height` 保留防抖动 |
| 搜索 | “最短路”命中 3 条，点击结果落到 `/posts/2014/08/13/01-最短路径-SPFA/` |
| 旧 URL 跳转 | `/acm/dfs/2014/05/19/HDOJ-1016.html` → `/posts/2014/05/19/HDOJ-1016/` |
| 归档/分类/子分类/标签/关于/404 | 全部 200，标题与 H1 正确；`/categories/acm/dfs/`、`/tags/icpc/` 正常 |
| RSS / Atom / Sitemap / robots.txt | 均 200 且内容类型正确 |
| 减少动效 | `prefers-reduced-motion: reduce` 下直接换页，不播放转场 |
| 移动端 390×844 | 无横向溢出（首页与文章页 `scrollWidth - clientWidth = 0`） |
| 控制台错误 | 无（仅测试脚本故意访问不存在 URL 产生的 404） |

---

## 11. 参考来源

**框架与趋势**

- Best Static Site Generators in 2026, Ranked by Job — devresourc.es：https://devresourc.es/blog/best-static-site-generator
- Top 7 Static Site Generators for 2026 — edgewisely.com：https://www.edgewisely.com/top-7-static-site-generators-2026
- Astro Statistics 2026（webatla，2026-12-20 数据）：https://webatla.com/blog/astro-statistics
- 9 Best Static Site Generators in 2026 (Real Benchmarks) — talos.tools：https://talos.tools/blog/best-static-site-generators-2026
- 10 Best Static Site Generators — teczpert.com：https://teczpert.com/best-static-site-generators
- Astro 官方迁移指南（含 Jekyll 入口）：https://docs.astro.build/en/guides/migrate-to-astro/

**Windows Phone 设计语言与动效**

- Windows Phone page transitions（WinJS 3/4、WP Toolkit、WP 8.1 XAML 实现逐项对比，ORCA）：https://corepunch.github.io/orca/windows-phone-transitions
- Windows Phone 动画、动作和输出（Microsoft Learn，中文）：https://learn.microsoft.com/zh-cn/previous-versions/windows/apps/hh202871(v=vs.105)
- Windows Phone 7 使用者介面設計與互動操作指南（微软官方 PDF）：https://download.microsoft.com/download/8/E/3/8E3124FC-A176-4B95-BD75-FD12FB490F4A/UI_Design_and_Interaction_Guide_for_Windows_Phone_7_v2.0_zh_tw.pdf
- 在您的應用程式中使用動畫（WinJS 动画库列表）：https://learn.microsoft.com/zh-tw/previous-versions/windows/apps/dn127042(v=win.10)
- WinJS.UI.Animation.continuumForwardIn / continuumForwardOut：https://learn.microsoft.com/zh-tw/previous-versions/windows/apps/dn596131(v=win.10)
- WP8 强调色（AccentColors）色值整理：https://cloud.tencent.com/developer/ask/sof/101094464
- Selawik（微软开源、与 Segoe UI 度量兼容的字体，MIT）：https://github.com/microsoft/Selawik

**数据口径说明**：GitHub stars / release 为 2026-12-03 前后第三方检索读数；站点占比来自 webatla 2026-12-20 文件，其口径会随识别方法调整，仅用于判断趋势；WinJS 时长与曲线来自其 `Animations.js` 源码整理，WP 8.1 XAML 的时序为社区从源码推导，Web 复刻以视觉对齐为准。
