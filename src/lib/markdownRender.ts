import DOMPurify from 'dompurify';
import hljs from 'highlight.js';
import { Marked, Renderer } from 'marked';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders Markdown to sanitized HTML with syntax highlighting, interactive checkboxes,
 * [[wikilinks]], #tags, and Obsidian-style callouts.
 */
export function renderJournalMarkdown(markdown: string): string {
  let taskIndex = 0;

  const renderer = new Renderer();

  renderer.code = ({ text, lang }) => {
    const language = (lang || '').trim().toLowerCase();
    let highlighted: string;
    if (language && hljs.getLanguage(language)) {
      highlighted = hljs.highlight(text, { language }).value;
    } else {
      highlighted = hljs.highlightAuto(text).value;
    }
    const label = escapeHtml(language || 'text');
    const rawAttr = encodeURIComponent(text);
    return `<pre class="code-block"><div class="code-header"><span>${label}</span><button type="button" class="copy-code-btn" data-copy-code="${rawAttr}">Copy</button></div><code class="hljs">${highlighted}</code></pre>`;
  };

  renderer.listitem = (token) => {
    const bodyHtml = markedInstance.parser(token.tokens);
    if (token.task) {
      const idx = taskIndex++;
      const checkedAttr = token.checked ? ' checked' : '';
      return `<li class="task-list-item"><input type="checkbox" data-task-index="${idx}"${checkedAttr} /><div>${bodyHtml}</div></li>\n`;
    }
    return `<li>${bodyHtml}</li>\n`;
  };

  renderer.blockquote = (token) => {
    const inner = markedInstance.parser(token.tokens);
    const calloutMatch = inner.match(
      /^<p>\[!(NOTE|TIP|IDEA|BUG|SHIP|WARNING)\]\s*([^\n<]*)/i,
    );
    if (calloutMatch) {
      const kind = calloutMatch[1].toUpperCase();
      const customTitle = calloutMatch[2]?.trim() || kind;
      const cleaned = inner.replace(
        /^<p>\[!(NOTE|TIP|IDEA|BUG|SHIP|WARNING)\][^\n<]*(?:<br\s*\/?>|\n)?/i,
        '<p>',
      );
      return `<div class="callout"><div class="callout-title">${escapeHtml(kind)} · ${escapeHtml(customTitle)}</div>${cleaned}</div>`;
    }
    return `<blockquote>${inner}</blockquote>`;
  };

  const markedInstance = new Marked({
    gfm: true,
    breaks: true,
    renderer,
  });

  // Pre-process [[wikilinks]] outside code fences into custom anchor/span placeholders
  const tokenized = transformInlineTokensOutsideCode(markdown);
  const rawHtml = markedInstance.parse(tokenized) as string;

  return DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: [
      'data-wikilink',
      'data-tag',
      'data-task-index',
      'data-copy-code',
      'type',
      'checked',
    ],
    ADD_TAGS: ['button', 'input'],
  });
}

function transformInlineTokensOutsideCode(markdown: string): string {
  // Split by fenced code blocks and inline code so we never rewrite code examples
  const segments = markdown.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return segments
    .map((seg, i) => {
      if (i % 2 === 1) return seg;
      return seg
        .replace(
          /\[\[([^\]|#\n]+)(?:#([^\]|\n]+))?(?:\|([^\]]+))?\]\]/g,
          (_m, target: string, _heading: string, alias: string) => {
            const slug = target.trim();
            const label = (alias || slug).trim();
            return `<button type="button" class="wikilink-chip" data-wikilink="${escapeHtml(slug)}">↗ ${escapeHtml(label)}</button>`;
          },
        )
        .replace(
          /(^|[\s(])#([a-zA-Z][a-zA-Z0-9_-]{1,39})\b/g,
          (_m, prefix: string, tag: string) => {
            const norm = tag.toLowerCase();
            return `${prefix}<button type="button" class="inline-tag-chip" data-tag="${escapeHtml(norm)}">#${escapeHtml(tag)}</button>`;
          },
        );
    })
    .join('');
}

/**
 * Toggles the Nth markdown task checkbox (- [ ] <-> - [x]) in source text.
 */
export function toggleTaskAtIndex(markdown: string, targetIndex: number): string {
  let current = 0;
  return markdown.replace(/^(\s*[-*]\s+\[)([ xX])(\])/gm, (full, pre, state, post) => {
    if (current++ === targetIndex) {
      const next = state.toLowerCase() === 'x' ? ' ' : 'x';
      return `${pre}${next}${post}`;
    }
    return full;
  });
}
