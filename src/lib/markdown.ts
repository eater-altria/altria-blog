import { escape as escapeHtml } from "html-escaper";
import { Marked, type Tokens } from "marked";
import { highlightCode } from "@/lib/prism-highlight";

const markdownEngine = new Marked({
  gfm: true,
});

markdownEngine.use({
  renderer: {
    code(token: Tokens.Code): string | false {
      if (token.lang === "mermaid") {
        return `<div class="mermaid-container"><pre class="mermaid">${escapeHtml(token.text)}</pre></div>\n`;
      }
      const rawLang = (token.lang ?? "").trim().split(/\s+/)[0] ?? "";
      const { html, language } = highlightCode(token.text, rawLang);
      return `<pre class="language-${escapeHtml(language)}"><span class="code-lang">${escapeHtml(language)}</span><code class="language-${escapeHtml(language)}">${html}</code></pre>\n`;
    },
  },
});

export const renderMarkdownToHtml = (markdown: string) =>
  markdownEngine.parse(markdown, { async: true }) as Promise<string>;
