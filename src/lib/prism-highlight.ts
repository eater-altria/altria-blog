import { escape as escapeHtml } from "html-escaper";
import Prism from "prismjs";

/* Server-side syntax highlighting for the published article render. Mirrors the
   editor preview, which highlights via @uiw's rehype-prism-plus (also Prism), so
   both emit the same `.token.*` classes and share one warm theme in globals.css.

   Languages are imported as side effects (each registers its grammar on the
   Prism singleton). Order matters: grammars that extend others must load after
   their base. Pure JS, no Node/DOM APIs — safe on the Workers runtime. */
import "prismjs/components/prism-markup.js"; // html / xml / svg
import "prismjs/components/prism-css.js";
import "prismjs/components/prism-clike.js";
import "prismjs/components/prism-javascript.js";
import "prismjs/components/prism-typescript.js";
import "prismjs/components/prism-jsx.js";
import "prismjs/components/prism-tsx.js";
import "prismjs/components/prism-json.js";
import "prismjs/components/prism-bash.js";
import "prismjs/components/prism-python.js";
import "prismjs/components/prism-go.js";
import "prismjs/components/prism-rust.js";
import "prismjs/components/prism-java.js";
import "prismjs/components/prism-c.js";
import "prismjs/components/prism-cpp.js";
import "prismjs/components/prism-sql.js";
import "prismjs/components/prism-yaml.js";
import "prismjs/components/prism-markdown.js";
import "prismjs/components/prism-diff.js";
import "prismjs/components/prism-toml.js";

/** Common shorthands → the grammar Prism registers them under. */
const LANGUAGE_ALIASES: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  yml: "yaml",
  py: "python",
  rs: "rust",
  golang: "go",
  "c++": "cpp",
  md: "markdown",
  html: "markup",
  xml: "markup",
  svg: "markup",
};

/**
 * Highlights `code` for the given fence info string. Returns the token HTML
 * (already escaped by Prism) and the resolved language label. Unknown languages
 * fall back to plain escaped text.
 */
export function highlightCode(code: string, lang: string): { html: string; language: string } {
  const key = LANGUAGE_ALIASES[lang] ?? lang;
  const grammar = key ? Prism.languages[key] : undefined;
  if (grammar) {
    return { html: Prism.highlight(code, grammar, key), language: key };
  }
  return { html: escapeHtml(code), language: lang || "text" };
}
