# Altria Journal — 界面设计说明

本文档描述本博客前端的视觉语言与实现约定，便于新增页面时与现有风格保持一致。

> **方向说明（2026-05）**：视觉方向为 **暖色纸本日记 + 棕褐/琥珀主色 + 衬线斜体 + 手写体点缀**。
> 该方向已在 `globals.css`（调色板、按钮、代码底）与 `layout.tsx`（字体）落地——下表令牌即当前实现值。新页面请直接复用这些令牌与组件类。

## 设计关键词

落笔时先对齐这组词，再写具体样式：

- **暖色纸本日记**：像翻开一本旧笔记本，米杏纸面、棕褐墨迹，安静、可慢读，偏「编辑室 / 书桌」而非高对比「控制台」。
- **棕褐 / 琥珀主色**：强调色是温暖的棕（亮）与金（暗），用于链接悬停、描边、代码浅底、按钮；避免大色块铺满。
- **衬线 + 斜体标题**：标题用衬线体（Lora / Noto Serif SC），首屏大标题可走 **斜体** 增添文学气；正文 UI 用无衬线。
- **手写体点缀**：装饰性短句（eyebrow「Welcome back」、页脚题词、统计数字）用手写体（Caveat），点到为止，不进正文。
- **虚线分割**：区块/文章头尾分割线用 **虚线**（dashed），比实线更轻、更像手账。
- **可拾起的纸片**：大圆角卡片 + 柔和阴影，悬停轻微上移；按钮为全圆角药丸形。
- **护眼夜读**：深色方案是「深褐 + 暖金」而非冷灰黑，保持纸本的温度。
- **动效克制**：仅链接、按钮、卡片有过渡；不喧宾夺主。

## 整体气质

- **暖色纸本 + 轻玻璃**：米杏背景（`--background`）、细网格与纵向渐变叠加，阅读区安静。
- **主色为棕褐 / 琥珀强调**（`--accent`）：用于悬停链接、描边强调、代码浅底、主按钮等；避免用大色块铺满整屏。
- **圆角偏大**：卡片约 `14px`，主按钮为全圆角药丸形（`999px`），与柔和阴影一起形成「可拾起的纸片」感。
- **分割偏虚线**：文章头尾、区块之间优先用 `dashed` 分割线。
- **动效克制**：全局 `a` 与按钮类有过渡；卡片悬停轻微上移（`translateY(-2px)` + 阴影）。

## 设计令牌（CSS 变量）

定义位置：`src/app/globals.css` 的 `:root`（亮）、`:root[data-theme="dark"]` 与无 JS 的 `@media` 兜底（暗）。下表为当前实现值（亮 / 暗）。

| 令牌 | 用途 | 实现值（亮 / 暗）|
|------|------|------|
| `--background` | 页面底色 | `#f5ebd9` / `#241a10` |
| `--surface`（卡片底） | 卡片玻璃底 | `rgba(251,245,233,.88)` / `rgba(51,37,24,.82)` |
| `--surface-strong` | 内层衬底 | `#f3e7d0` / `#2e2317` |
| `--foreground` | 主标题、正文 | `#3d2e1f` / `#ead9bd` |
| `--muted` | 副文案、次要链接 | `#6e5640` / `#bca685` |
| `--muted-strong` | 更弱的标注/计数 | `#a08c70` / `#85745c` |
| `--surface-border` / `--line-strong` | 卡片边 / 强调边 | `rgba(155,106,58,.22)` / `rgba(212,165,116,.2)` |
| `--line-soft`（多走虚线分割） | 弱分割线 | `rgba(120,90,50,.16)` / `rgba(220,190,140,.1)` |
| `--accent` | 棕褐 / 琥珀主色（链接、描边、主按钮底） | `#9b6a3a` / `#d4a574` |
| `--accent-soft` | 半透明强调底（悬停、聚焦 ring、标签底） | `rgba(155,106,58,.12)` / `rgba(212,165,116,.14)` |
| `--accent-bg` | 不透明浅强调底（分类胶囊等） | `#f0e0c8` / `#3d2d1c` |
| `--btn-primary-hover-bg` | 主按钮悬停底 | `#855a31` / `#e2b889` |
| `--on-accent` | 主按钮文字色 | `#fbf5e9` / `#1d150d` |
| `--code-bg` | 行内/块代码浅底 | `#f0e4cc` / `#1d150d` |
| `--danger` | 表单错误、危险操作（删除） | `#c25450` / `#e8857e` |

深色方案：完整暗色调色板见 `:root[data-theme="dark"]`。`<html>` 上的 `data-theme` 由 `layout.tsx` 顶部预水合内联脚本根据 `localStorage.theme`（`light` / `dark` / `system`，缺省 `system`）解析后写入，CSS 只需匹配 `light` 或 `dark`。无 JS 时回退到 `@media (prefers-color-scheme: dark)`。新增颜色时为两套主题同时写入令牌，避免切换穿帮；半透明叠层走已定义的 `--surface-raised` / `--input-bg` 等，不要直接写 `bg-white/60`。**暗色保持「深褐 + 暖金」而非冷灰黑。**

## 字体

- **正文 UI**：`Inter`（`--font-inter`，搭配 `PingFang SC` / `Microsoft YaHei` 等中文回退）；`body` 默认即此族。
- **标题 / 衬线**：拉丁走 `Lora`（`--font-lora`，含 italic），中文走**宋体系**（`Songti SC` / `SimSun` / `Source Han Serif SC` / `Noto Serif SC` 回退）。全局 `h1–h6` 已默认套用；首屏大标题可加 **斜体**（`italic`）。
- **手写点缀**：`Caveat`（`--font-caveat`），用 `.font-handwriting` / `.handwriting` 套用。仅限装饰性短句：eyebrow、页脚题词、统计数字等，**不用于正文或可读性要求高的文本**。
- **等宽**：`JetBrains Mono`（`--font-jetbrains`），用于代码块与 Markdown 编辑区。

字体经 `layout.tsx` 用 `next/font/google` 自托管注入；CSS 变量在 `globals.css` 的 `@theme inline` 映射为 Tailwind 的 `font-sans` / `font-serif` / `font-handwriting` / `font-mono`。新增字体时同步这两处。

## 布局与留白

- **主容器**：根布局 `max-w-7xl`、`mx-auto`、`px-4 sm:px-6`；主内容区 `py-10 sm:py-12`（见 `layout.tsx`）。
- **顶栏**：`sticky`、底部分割线 `--line-soft`、半透明底（`--background` + `ee`）与 `backdrop-blur(12px)`，与正文容器同宽约束。Logo 用 `BookOpen` 图标 + 衬线站名。
- **分栏**：首页为 `内容列 + 240px 侧栏` 的网格（分类 / 标签 / 统计），窄屏单列且侧栏上移。
- **文章正文宽度**：阅读区约 `max-w` 720px 居中。

## 排版层级

1. **手写 eyebrow**
   手写体（`.font-handwriting`）短句，置于大标题上方一行，棕褐色，如「Welcome back」。

2. **页面主标题**
   衬线体、`font-semibold`、`text-[var(--foreground)]`；首屏大标题可走 **斜体**，字号 `clamp(2rem, 5vw, 2.8rem)`。

3. **区块小标题**
   衬线、`uppercase`、字距放宽（`letter-spacing: 0.05em`），常配小图标（如 `Folder` / `Tag`）。

4. **段落说明**
   无衬线、`text-[var(--muted)]`、行高约 `1.7`。

5. **文章内排版**
   使用 `article-prose`（或参考实现的 `altria-content`）容器：
   - 链接：`--accent` 色、下划线 `text-underline-offset: 3px`；
   - 引用：左侧 `--accent` 3px 实线 + `--surface-strong` 底 + 斜体，右侧圆角；
   - 分割线：`dashed`；
   - 代码块：`--code-bg` 底、圆角、右上角小号语言标签。

## 组件类名（请在 TSX 中优先使用）

这些类在 `globals.css` 中实现；`cyber-*` 为历史别名，新代码请用左侧名称。

| 语义名 | 作用 |
|--------|------|
| `surface-card` | 卡片面板：`--surface` 底、`--surface-border` 边、圆角 `14px`、柔和阴影；悬停上移 |
| `story-link` | 正文/列表内链接：默认前景色，悬停 `--accent` |
| `button-primary` | 主按钮：药丸形、`--accent` 填充、`--on-accent` 文字，悬停转 `--accent-soft` |
| `button-secondary` | 次按钮（ghost）：透明底 + `--surface-border` 描边，悬停浅底 |
| `soft-pill` | 标签 / 小徽章：`--surface-strong` 浅底药丸，悬停转 `--accent-bg` + `--accent`；选中态填充 `--accent` |
| `input-shell` | 表单输入：`--input-bg` 底、圆角 `10px`，聚焦 `--accent` 边 + 柔和 ring |
| `article-prose` | Markdown 渲染区基础排版（见上「文章内排版」）|

**状态色（无单独 utility 类时）**

- 错误 / 删除文案：`text-[var(--danger)]`（删除按钮可加 `--danger` 透明描边）。
- 成功 / 提示：`text-[var(--accent)]`。

## 重复出现的模式

- **返回链接 / 操作按钮**：ghost 药丸（`button-secondary`）+ 箭头或图标（`ChevronLeft` 等）。
- **分类胶囊**：`--accent-bg` 底 + `--accent` 文字的小药丸，置于卡片/文章头部。
- **标签云**：`soft-pill` 列表，带计数；选中态填充 `--accent`。
- **文章头部**：居中布局，分类胶囊 → 衬线大标题 → 日期（`Calendar` 图标）→ `dashed` 分割线。
- **统计卡 / 页脚题词**：手写体（Caveat）短句承载情绪文案，如「共 N 篇」「书写，是给时间的礼物」。
- **评论区**：输入卡（`surface-card`）+ 留言列表卡；作者名用 `--accent`，时间用 `--muted-strong` 相对时间。

## 与 Tailwind 的配合

- 颜色除组件类外，多用任意值 `text-[var(--muted)]`、`border-[var(--line-soft)]` 等，避免引入第二套调色板。
- `@theme inline` 仅映射少量颜色与字体到 Tailwind；扩展主题时保持与 `:root` 同步。

## 检查清单（新页面）

- [ ] 主色 / 分割 / 字体是否对齐「暖棕 + 衬线斜体 + 手写点缀 + 虚线」方向？
- [ ] 是否复用 `surface-card` / `button-*` / `input-shell` / `story-link` / `soft-pill`？
- [ ] 装饰性手写体是否仅用于短句点缀，未侵入正文？
- [ ] 区块是否具备「eyebrow / 主标题 / 说明」层级之一？
- [ ] 分割线优先 `dashed`？卡片是否有圆角 + 悬停上移？
- [ ] 错误与禁用态是否有对比度与 `disabled:opacity-60` 等一致处理？
- [ ] 暗色是否保持「深褐 + 暖金」而非冷灰黑？
