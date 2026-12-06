import { useMemo } from 'react';
import { renderJournalMarkdown, toggleTaskAtIndex } from '../lib/markdownRender';

interface MarkdownPreviewProps {
  markdown: string;
  onChangeMarkdown: (next: string) => void;
  onOpenWikiLink: (target: string) => void;
  onSelectTag: (tag: string) => void;
}

export function MarkdownPreview({
  markdown,
  onChangeMarkdown,
  onOpenWikiLink,
  onSelectTag,
}: MarkdownPreviewProps) {
  const html = useMemo(() => renderJournalMarkdown(markdown), [markdown]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;

    const copyBtn = target.closest<HTMLButtonElement>('[data-copy-code]');
    if (copyBtn) {
      const raw = decodeURIComponent(copyBtn.dataset.copyCode ?? '');
      navigator.clipboard?.writeText(raw).then(() => {
        const orig = copyBtn.textContent;
        copyBtn.textContent = 'Copied!';
        window.setTimeout(() => {
          copyBtn.textContent = orig || 'Copy';
        }, 1200);
      });
      return;
    }

    const wikiBtn = target.closest<HTMLElement>('[data-wikilink]');
    if (wikiBtn) {
      const slug = wikiBtn.dataset.wikilink;
      if (slug) onOpenWikiLink(slug);
      return;
    }

    const tagBtn = target.closest<HTMLElement>('[data-tag]');
    if (tagBtn) {
      const tag = tagBtn.dataset.tag;
      if (tag) onSelectTag(tag);
      return;
    }

    const checkbox = target.closest<HTMLInputElement>('input[type="checkbox"][data-task-index]');
    if (checkbox) {
      const idx = Number(checkbox.dataset.taskIndex);
      if (!Number.isNaN(idx)) {
        onChangeMarkdown(toggleTaskAtIndex(markdown, idx));
      }
    }
  };

  return (
    <div
      onClick={handleClick}
      className="journal-prose h-full overflow-y-auto px-6 py-5 sm:px-8"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
