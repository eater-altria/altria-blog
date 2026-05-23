# 变更与测试文档 — SEO / 搜索 / 标签 / OG 图

> 本次共四个阶段：**A** SEO 基础（OG/Twitter meta + JSON-LD + robots + 404/error）、**D** 站内搜索、**C** 标签、**B** 动态 OG 分享图。
> 这份文档列出「改了什么 + 怎么测」。测完可删掉本文件（它不需要提交）。

---

## 0. 准备

```bash
# 1) 本地 D1 应用迁移（新增 0007 全文搜索、0008 标签）。我已在本地跑过，
#    但如果你是干净环境/换了机器，先跑一次：
npm run d1:migrate:local

# 2) 起开发服务器（Node 运行时，连本地 .wrangler 的 D1/R2）
npm run dev
# 终端会打印实际端口，可能是 3000，也可能顺延到 3001/3002。下面用 $URL 代指。
```

> 现状：本地库里只有 1 篇已发布文章，slug = `post`（标题「墙根」）。下面很多链接基于它。

可选——真正的生产运行时（workerd）验证，比 dev 更接近线上（OG 图的最终验证就靠它）：

```bash
npm run preview:worker   # 构建 + 在 http://localhost:8787 用 workerd 跑
```

---

## 阶段 A — SEO 基础

### A1. 每篇文章的 OG / Twitter / 描述 meta（`generateMetadata`）
**怎么测**：打开文章页查看源码里的 `<head>`：
```bash
curl -s $URL/writing/post | grep -oE '<meta (property|name)="(og:|twitter:|description)[^>]*>|<link rel="canonical[^>]*>'
```
**预期**：能看到 `og:title`/`og:description`/`og:type=article`/`article:published_time`/`og:image`、`twitter:card=summary_large_image`、`description`、`<link rel="canonical">`。

### A2. JSON-LD 结构化数据（BlogPosting）
```bash
curl -s $URL/writing/post | grep -o 'application/ld+json.*BlogPosting'
```
**预期**：页面里有一段 `<script type="application/ld+json">`，内含 `"@type":"BlogPosting"`、`headline`、`datePublished`、`dateModified`、`author`、`timeRequired`（形如 `PT5M`）、`inLanguage:"zh-CN"`。
也可把整篇文章 URL 贴到 Google「[富媒体结果测试](https://search.google.com/test/rich-results)」（需公网，部署后再测）。

### A3. robots.txt
浏览器或 curl 打开 `$URL/robots.txt`
**预期**：`Allow: /`，并 `Disallow:` `/admin`、`/api`、`/me`、`/login`、`/register`；底部有 `Sitemap:` 和 `Host:`（指向 `https://docs.altriayu.uk`）。

### A4. 自定义 404
浏览器打开一个不存在的地址，如 `$URL/writing/this-does-not-exist` 或 `$URL/nope`
**预期**：看到自定义的「页面走丢了 / 404」卡片（不是 Next 默认黑白页），有「回到首页」「浏览文章归档」。

### A5. error 边界
不易自然触发（需要服务端渲染抛错）。代码层面已添加 `src/app/error.tsx`（客户端组件，带「重试」按钮）。可暂时跳过，或人为在某页面 `throw` 一下验证。

---

## 阶段 D — 站内搜索

入口：顶部导航新增「**搜索**」，或直接访问 `$URL/search`。

### D1. 空状态
打开 `$URL/search`（不带关键词）
**预期**：精修过的搜索条（左侧放大镜图标 + 内嵌「搜索」按钮 + 聚焦时高亮环）；下方一张带圆形图标的「开始搜索」空状态卡片。

### D2. 中文搜索（≥3 字，走 FTS5 trigram）
搜索框输入 `超自然`，或访问 `$URL/search?q=超自然`
**预期**：返回「墙根」一篇；标题/摘要里命中的词高亮（`<mark>`）；摘要是干净正文（已剥离 frontmatter / markdown 符号）。

### D3. 短词兜底（1–2 字，走 LIKE）
搜索 `墙根`（2 字，trigram 不覆盖，自动走 LIKE）
**预期**：依然能搜到「墙根」。

### D4. 无结果
搜索 `zzzznomatch`
**预期**：「没有找到与「…」相关的文章」卡片 + 去归档的链接。

> 说明：搜索只覆盖**已发布**文章（草稿永不出现）。索引在「发布」时自动维护（含改稿重发、删文）。

---

## 阶段 C — 标签（frontmatter 驱动）

> 标签来源：文章 markdown 顶部 frontmatter 的 `tags` 字段，**发布时**写入数据库。
> ⚠️ 现有「墙根」用的是 `keywords` 不是 `tags`，所以默认它没有标签——要看到标签效果，按下面 C0 造数据。

### C0. 造一篇带标签的数据（二选一）

**方式一（推荐，走真实发布流程）**：登录后台 → 编辑某篇 → 在 frontmatter 写：
```yaml
---
title: 测试标签文章
slug: tag-demo
tags: [工程, AI, 随笔]
---
正文内容……
```
→ 保存草稿 → 点「发布」。标签会在发布时同步进库。

**方式二（快速，直接塞数据库验证展示）**：
```bash
# 给现有「墙根」临时加两个标签，验证展示，验证完记得删
npx wrangler d1 execute cf-edge-blog-db --local --command \
 "INSERT OR IGNORE INTO post_tags(post_id,tag) VALUES \
  ('3f5513eb-e93b-46c0-89fa-2bcaf3ab0059','工程'), \
  ('3f5513eb-e93b-46c0-89fa-2bcaf3ab0059','随笔');"
```

### C1. 标签索引页
`$URL/writing/tags`
**预期**：所有标签以 chip 展示，每个 chip 带文章数（如 `#工程 1`）。

### C2. 标签归档页
点任意标签，或访问 `$URL/writing/tags/工程`
**预期**：标题 `#工程`，「共 N 篇文章」，下面是该标签的文章卡片网格。

### C3. 文章卡片显示标签
首页 `$URL/` 和归档页 `$URL/writing`
**预期**：每张 PostCard 摘要下方出现标签 chip。

### C4. 文章页显示标签
`$URL/writing/<带标签文章的slug>`
**预期**：标题区下方出现标签 chip（这条直接读 frontmatter，不依赖数据库）。

### C5. 首页「关注主题」用真实标签
首页右上「关注主题」卡片
**预期**：原来硬编码的「Engineering · AI」换成了真实的热门标签 chip + 「查看全部标签 →」。无标签时回退显示「Engineering · AI」。

### C6.（用了方式二的话）清理临时数据
```bash
npx wrangler d1 execute cf-edge-blog-db --local --command \
 "DELETE FROM post_tags WHERE post_id='3f5513eb-e93b-46c0-89fa-2bcaf3ab0059';"
```

---

## 阶段 B — 动态 OG 分享图

每篇文章自动生成 1200×630 的品牌分享卡片（标题 + ALTRIA JOURNAL + 站点域名）。

### B1. 直接看生成的图（dev）
浏览器打开 `$URL/writing/post/opengraph-image`
**预期**：一张图片——左上「ALTRIA JOURNAL」带绿色小条，大号粗体中文标题「墙根」（**中文要正常显示，不是方块/豆腐**），左下站点域名，右下「阅读文章 →」，米色背景 + 右上角淡绿径向光晕。
Twitter 版同图：`$URL/writing/post/twitter-image`

### B2. meta 是否指向这张图
```bash
curl -s $URL/writing/post | grep -oE '<meta property="og:image" content="[^"]+"|<meta name="twitter:image" content="[^"]+"'
```
**预期（dev）**：URL 形如 `http://localhost:xxxx/writing/post/opengraph-image?<hash>`。
**预期（生产/preview:worker）**：必须是 `https://docs.altriayu.uk/...`（不能是 localhost，否则分享会坏——这点我已通过 `metadataBase` 修掉，preview 实测正确）。

### B3.（强烈建议）workerd 真机验证
dev 是 Node 运行时；线上是 Cloudflare workerd。OG 图依赖 WASM 渲染 + 运行时拉字体，**最终以 workerd 为准**：
```bash
npm run preview:worker        # http://localhost:8787
# 然后：
curl -s -o og.png http://localhost:8787/writing/post/opengraph-image && file og.png
open og.png                   # 确认中文渲染正常
curl -s http://localhost:8787/writing/post | grep -o 'og:image" content="[^"]*"'   # 应为 https://docs.altriayu.uk/...
```
> 我已在 workerd 上跑通：返回合法 PNG、中文正常、`x-opennext:1`、og:image 用生产域名。

### B4. 真实分享预览（部署后）
部署后把文章链接贴到这些验证器看卡片：
- X/Twitter：https://cards-dev.twitter.com/validator
- 通用 OG：https://www.opengraph.xyz/ 或微信发给自己看链接卡片

---

## 部署前必做 ⚠️

**远程 D1 迁移**（本次新增 0007 全文搜索、0008 标签两张表/触发器，生产库还没建）：
```bash
npx wrangler d1 migrations apply cf-edge-blog-db --remote
```
> 之前这条撞到过 Cloudflare 瞬时 `7403`（已确认是 API 抖动，非权限问题），重试即可。

部署：
```bash
npm run deploy:worker
```

迁移跑完后，**线上历史文章默认还没标签**（标签在发布时同步）。想让旧文有标签：在其 frontmatter 加 `tags: [...]` 后重新发布即可。全文搜索的旧文已由迁移自动回填，无需重发。

---

## 改动文件清单

**新增**
- `migrations/0007_posts_fts.sql`、`migrations/0008_post_tags.sql`
- `src/app/robots.ts`、`src/app/not-found.tsx`、`src/app/error.tsx`
- `src/app/search/page.tsx`
- `src/app/writing/tags/page.tsx`、`src/app/writing/tags/[tag]/page.tsx`
- `src/app/writing/[slug]/opengraph-image.tsx`、`twitter-image.tsx`
- `src/lib/post-meta.ts`、`post-loader.ts`、`search.ts`、`tags.ts`、`og-image.tsx`
- `src/components/site/TagList.tsx`

**修改**
- `src/app/writing/[slug]/page.tsx`（generateMetadata + JSON-LD + 标签 + 共享 loader）
- `src/app/layout.tsx`（metadataBase）、`src/app/page.tsx`（真实标签）、`src/app/sitemap.ts`（标签页）
- `src/components/Nav.tsx`（搜索入口）、`src/components/site/PostCard.tsx`（标签）
- `src/lib/blog.ts`（标签 + plain-text 抽取）、`src/lib/site.ts`（站点常量）
- `src/db/schema.ts`（post_tags）、发布路由 `src/app/api/admin/posts/[id]/publish/route.ts`（同步标签）

**验证状态**：`tsc` 通过、改动文件 ESLint 0 错、22 单测全过、OpenNext 构建通过、workerd preview 实测通过。
