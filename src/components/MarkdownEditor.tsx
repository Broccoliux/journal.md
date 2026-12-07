import {
  CheckSquare,
  Code2,
  Lightbulb,
  Link2,
  PenTool,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SLASH_BLOCKS, type SlashBlock } from '../lib/creativePrompts';

interface LinkSuggestion {
  id: string;
  label: string;
  kind: 'entry' | 'note';
}

interface MarkdownEditorProps {
  value: string;
  onChange: (next: string) => void;
  onSaveNow: () => void;
  onCycleViewMode: () => void;
  onOpenSketch: () => void;
  onInsertCreativePrompt: () => void;
  linkSuggestions: LinkSuggestion[];
  editorRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export function MarkdownEditor({
  value,
  onChange,
  onSaveNow,
  onCycleViewMode,
  onOpenSketch,
  onInsertCreativePrompt,
  linkSuggestions,
  editorRef: externalRef,
}: MarkdownEditorProps) {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const textareaRef = externalRef ?? internalRef;

  const [slashState, setSlashState] = useState<{
    active: boolean;
    startIdx: number;
    query: string;
    selected: number;
  }>({ active: false, startIdx: 0, query: '', selected: 0 });

  const [wikiState, setWikiState] = useState<{
    active: boolean;
    startIdx: number;
    query: string;
    selected: number;
  }>({ active: false, startIdx: 0, query: '', selected: 0 });

  const filteredSlash = useMemo(() => {
    const q = slashState.query.toLowerCase();
    return SLASH_BLOCKS.filter(
      (b) =>
        b.label.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q),
    );
  }, [slashState.query]);

  const filteredWiki = useMemo(() => {
    const q = wikiState.query.toLowerCase();
    return linkSuggestions
      .filter(
        (item) =>
          item.id.toLowerCase().includes(q) || item.label.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [wikiState.query, linkSuggestions]);

  useEffect(() => {
    setSlashState((s) => ({ ...s, selected: 0 }));
  }, [slashState.query]);

  useEffect(() => {
    setWikiState((w) => ({ ...w, selected: 0 }));
  }, [wikiState.query]);

  const insertAtSelection = (text: string, replaceStart?: number, replaceEnd?: number) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(value + text);
      return;
    }
    const start = replaceStart ?? el.selectionStart;
    const end = replaceEnd ?? el.selectionEnd;
    const next = value.slice(0, start) + text + value.slice(end);
    onChange(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + text.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const wrapSelection = (before: string, after: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end);
    const replacement = `${before}${selected || 'text'}${after}`;
    const next = value.slice(0, start) + replacement + value.slice(end);
    onChange(next);
    window.requestAnimationFrame(() => {
      el.focus();
      if (selected) {
        el.setSelectionRange(start + before.length, start + before.length + selected.length);
      } else {
        el.setSelectionRange(start + before.length, start + before.length + 4);
      }
    });
  };

  const applySlashBlock = (block: SlashBlock) => {
    const el = textareaRef.current;
    const cursor = el ? el.selectionStart : value.length;
    if (block.kind === 'sketch') {
      const next = value.slice(0, slashState.startIdx) + value.slice(cursor);
      onChange(next);
      setSlashState({ active: false, startIdx: 0, query: '', selected: 0 });
      onOpenSketch();
      return;
    }
    insertAtSelection(block.template ?? '', slashState.startIdx, cursor);
    setSlashState({ active: false, startIdx: 0, query: '', selected: 0 });
  };

  const applyWikiSuggestion = (item: LinkSuggestion) => {
    const el = textareaRef.current;
    const cursor = el ? el.selectionStart : value.length;
    insertAtSelection(`[[${item.id}]]`, wikiState.startIdx, cursor);
    setWikiState({ active: false, startIdx: 0, query: '', selected: 0 });
  };

  const detectTriggers = (text: string, cursorPos: number) => {
    const before = text.slice(0, cursorPos);
    const lineStart = before.lastIndexOf('\n') + 1;
    const currentLinePrefix = before.slice(lineStart);

    // Detect [[wikilink query
    const wikiMatch = currentLinePrefix.match(/\[\[([^\]\n]*)$/);
    if (wikiMatch) {
      setWikiState({
        active: true,
        startIdx: cursorPos - wikiMatch[0].length,
        query: wikiMatch[1],
        selected: 0,
      });
      setSlashState((s) => (s.active ? { ...s, active: false } : s));
      return;
    }
    if (wikiState.active) {
      setWikiState((w) => ({ ...w, active: false }));
    }

    // Detect /slash at start of line or after space
    const slashMatch = currentLinePrefix.match(/(?:^|\s)\/([a-zA-Z0-9_-]*)$/);
    if (slashMatch) {
      const slashOffset = slashMatch[0].startsWith(' ') || slashMatch[0].startsWith('\t') ? 1 : 0;
      setSlashState({
        active: true,
        startIdx: cursorPos - slashMatch[0].length + slashOffset,
        query: slashMatch[1],
        selected: 0,
      });
    } else if (slashState.active) {
      setSlashState((s) => ({ ...s, active: false }));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    onChange(next);
    detectTriggers(next, e.target.selectionStart);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Handle slash menu navigation
    if (slashState.active && filteredSlash.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashState((s) => ({ ...s, selected: (s.selected + 1) % filteredSlash.length }));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashState((s) => ({
          ...s,
          selected: (s.selected - 1 + filteredSlash.length) % filteredSlash.length,
        }));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        applySlashBlock(filteredSlash[slashState.selected]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashState((s) => ({ ...s, active: false }));
        return;
      }
    }

    // Handle wiki autocomplete navigation
    if (wikiState.active && filteredWiki.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setWikiState((w) => ({ ...w, selected: (w.selected + 1) % filteredWiki.length }));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setWikiState((w) => ({
          ...w,
          selected: (w.selected - 1 + filteredWiki.length) % filteredWiki.length,
        }));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        applyWikiSuggestion(filteredWiki[wikiState.selected]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setWikiState((w) => ({ ...w, active: false }));
        return;
      }
    }

    // Editor shortcuts
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onSaveNow();
      return;
    }
    if (mod && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      wrapSelection('**', '**');
      return;
    }
    if (mod && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      wrapSelection('*', '*');
      return;
    }
    if (mod && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      onCycleViewMode();
      return;
    }

    // Tab indentation
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = value.slice(0, start) + '  ' + value.slice(end);
      onChange(next);
      window.requestAnimationFrame(() => {
        el.setSelectionRange(start + 2, start + 2);
      });
      return;
    }

    // Smart list continuation on Enter
    if (e.key === 'Enter' && !e.shiftKey) {
      const el = e.currentTarget;
      const pos = el.selectionStart;
      if (pos !== el.selectionEnd) return;
      const lineStart = value.lastIndexOf('\n', pos - 1) + 1;
      const currentLine = value.slice(lineStart, pos);
      const listMatch = currentLine.match(/^(\s*)([-*]\s+\[[ xX]\]\s+|[-*]\s+|\d+\.\s+)(.*)$/);
      if (listMatch) {
        e.preventDefault();
        const [, indent, prefix, content] = listMatch;
        if (!content.trim()) {
          // Empty list item: terminate list
          const next = value.slice(0, lineStart) + '\n' + value.slice(pos);
          onChange(next);
          window.requestAnimationFrame(() => el.setSelectionRange(lineStart + 1, lineStart + 1));
          return;
        }
        let nextPrefix = prefix;
        if (/^[-*]\s+\[[ xX]\]\s+$/.test(prefix)) {
          nextPrefix = '- [ ] ';
        } else if (/^\d+\.\s+$/.test(prefix)) {
          const num = Number(prefix.match(/\d+/)?.[0] ?? 1);
          nextPrefix = `${num + 1}. `;
        }
        const insertion = `\n${indent}${nextPrefix}`;
        const next = value.slice(0, pos) + insertion + value.slice(pos);
        onChange(next);
        window.requestAnimationFrame(() => {
          const nextPos = pos + insertion.length;
          el.setSelectionRange(nextPos, nextPos);
        });
      }
    }
  };

  return (
    <div className="relative flex h-full flex-col">
      {/* Quick block toolbar */}
      <div
        className="flex shrink-0 flex-wrap items-center gap-1 border-b px-4 py-1.5 text-xs"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <button
          type="button"
          onClick={() => insertAtSelection('```ts\n\n```\n')}
          className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 hover:bg-white/5 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
          title="Insert fenced code block"
        >
          <Code2 className="h-3.5 w-3.5" style={{ color: 'var(--accent-text)' }} />
          Code
        </button>
        <button
          type="button"
          onClick={() => insertAtSelection('- [ ] ')}
          className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 hover:bg-white/5 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <CheckSquare className="h-3.5 w-3.5" />
          Task
        </button>
        <button
          type="button"
          onClick={() => insertAtSelection('> [!IDEA] Creative Spark\n> ')}
          className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 hover:bg-white/5 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Lightbulb className="h-3.5 w-3.5" />
          Callout
        </button>
        <button
          type="button"
          onClick={() => insertAtSelection('[[creative-principles]]')}
          className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 hover:bg-white/5 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Link2 className="h-3.5 w-3.5" />
          WikiLink
        </button>
        <button
          type="button"
          onClick={onOpenSketch}
          className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 hover:bg-white/5 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <PenTool className="h-3.5 w-3.5" />
          Sketch
        </button>
        <button
          type="button"
          onClick={onInsertCreativePrompt}
          className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 hover:bg-white/5 cursor-pointer"
          style={{ color: 'var(--accent-text)' }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Prompt
        </button>

        <span
          className="ml-auto hidden 2xl:inline shrink-0 font-code text-[11px]"
          style={{ color: 'var(--text-muted)' }}
        >
          <kbd className="rounded border px-1 py-0.5" style={{ borderColor: 'var(--border-subtle)' }}>/</kbd> blocks · <kbd className="rounded border px-1 py-0.5" style={{ borderColor: 'var(--border-subtle)' }}>[[</kbd> link
        </span>
      </div>

      {/* Main Markdown textarea */}
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        spellCheck={false}
        placeholder="Write your creative dev log here… Type / for structured blocks or [[ to link notes."
        className="min-h-0 w-full flex-1 resize-none bg-transparent px-6 py-5 font-code text-[13.5px] leading-[1.72] focus:outline-none"
        style={{ color: 'var(--text-primary)' }}
      />

      {/* Slash command popup */}
      {slashState.active && filteredSlash.length > 0 && (
        <div
          className="absolute left-6 bottom-16 z-30 w-80 max-h-64 overflow-y-auto rounded-xl border shadow-2xl p-1.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="px-2 py-1 font-code text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Insert Block
          </div>
          {filteredSlash.map((block, idx) => (
            <button
              key={block.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applySlashBlock(block);
              }}
              className="flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer"
              style={{
                backgroundColor:
                  idx === slashState.selected ? 'var(--accent-soft)' : 'transparent',
              }}
            >
              <span
                className="text-xs font-semibold"
                style={{
                  color:
                    idx === slashState.selected ? 'var(--accent-text)' : 'var(--text-primary)',
                }}
              >
                /{block.id} · {block.label}
              </span>
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {block.description}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* WikiLink autocomplete popup */}
      {wikiState.active && filteredWiki.length > 0 && (
        <div
          className="absolute left-6 bottom-16 z-30 w-80 max-h-60 overflow-y-auto rounded-xl border shadow-2xl p-1.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="px-2 py-1 font-code text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Link Entry or Note
          </div>
          {filteredWiki.map((item, idx) => (
            <button
              key={`${item.kind}-${item.id}`}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applyWikiSuggestion(item);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs cursor-pointer"
              style={{
                backgroundColor:
                  idx === wikiState.selected ? 'var(--accent-soft)' : 'transparent',
                color:
                  idx === wikiState.selected ? 'var(--accent-text)' : 'var(--text-primary)',
              }}
            >
              <span className="truncate font-medium">{item.label}</span>
              <span className="ml-2 shrink-0 font-code text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {item.kind === 'entry' ? item.id : `note:${item.id}`}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
