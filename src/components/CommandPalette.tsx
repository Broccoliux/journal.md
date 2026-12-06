import type { SearchResult } from '@shared/types';
import {
  Calendar,
  FileText,
  Maximize2,
  Moon,
  PenTool,
  Plus,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

interface CommandPaletteProps {
  open: boolean;
  theme: 'dark' | 'light';
  today: string;
  onClose: () => void;
  onOpenDate: (date: string) => void;
  onOpenNote: (slug: string) => void;
  onCreateNote: (slug: string) => void;
  onToggleTheme: () => void;
  onToggleZen: () => void;
  onOpenSketch: () => void;
  onInsertPrompt: () => void;
}

export function CommandPalette({
  open,
  theme,
  today,
  onClose,
  onOpenDate,
  onOpenNote,
  onCreateNote,
  onToggleTheme,
  onToggleZen,
  onOpenSketch,
  onInsertPrompt,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSelectedIdx(0);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(() => {
      api.search(query).then((res) => {
        if (!cancelled) {
          setResults(res.results.slice(0, 8));
          setSelectedIdx(0);
        }
      });
    }, 90);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open, query]);

  if (!open) return null;

  const actions = [
    {
      id: 'today',
      label: `Jump to Today (${today})`,
      icon: Calendar,
      run: () => onOpenDate(today),
    },
    {
      id: 'theme',
      label: `Switch to ${theme === 'dark' ? 'Light Studio Paper' : 'Dark Obsidian'} Theme`,
      icon: theme === 'dark' ? Sun : Moon,
      run: onToggleTheme,
    },
    {
      id: 'zen',
      label: 'Toggle Zen Focus Mode',
      icon: Maximize2,
      run: onToggleZen,
    },
    {
      id: 'sketch',
      label: 'Open Vector SVG Sketchpad',
      icon: PenTool,
      run: onOpenSketch,
    },
    {
      id: 'prompt',
      label: 'Insert Creative Engineering Prompt',
      icon: Sparkles,
      run: onInsertPrompt,
    },
  ].filter((a) => !query.trim() || a.label.toLowerCase().includes(query.toLowerCase()));

  const slugCandidate = query
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const totalItems = results.length + actions.length + (slugCandidate ? 1 : 0);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalItems > 0) setSelectedIdx((i) => (i + 1) % totalItems);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalItems > 0) setSelectedIdx((i) => (i - 1 + totalItems) % totalItems);
      return;
    }
    if (e.key === 'Enter' && totalItems > 0) {
      e.preventDefault();
      if (selectedIdx < results.length) {
        const r = results[selectedIdx];
        if (r.type === 'entry') onOpenDate(r.id);
        else onOpenNote(r.id);
        onClose();
      } else if (selectedIdx < results.length + actions.length) {
        actions[selectedIdx - results.length].run();
        onClose();
      } else if (slugCandidate) {
        onCreateNote(slugCandidate);
        onClose();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 backdrop-blur-sm pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 border-b px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search entries, #tags, [[notes]], or run a command…"
            className="w-full bg-transparent text-sm focus:outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <kbd
            className="rounded border px-1.5 py-0.5 font-code text-[10px]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-2">
          {results.length > 0 && (
            <div>
              <div
                className="px-2 py-1 font-code text-[10px] uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Entries & Evergreen Notes
              </div>
              {results.map((r, idx) => (
                <button
                  key={`${r.type}-${r.id}`}
                  type="button"
                  onClick={() => {
                    if (r.type === 'entry') onOpenDate(r.id);
                    else onOpenNote(r.id);
                    onClose();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      idx === selectedIdx ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  {r.type === 'entry' ? (
                    <Calendar className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                  ) : (
                    <FileText className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{r.title}</span>
                      <span className="font-code text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {r.id}
                      </span>
                    </div>
                    <p className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {r.snippet}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {actions.length > 0 && (
            <div>
              <div
                className="px-2 py-1 font-code text-[10px] uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Studio Commands
              </div>
              {actions.map((action, aIdx) => {
                const Icon = action.icon;
                const globalIdx = results.length + aIdx;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => {
                      action.run();
                      onClose();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm cursor-pointer"
                    style={{
                      backgroundColor:
                        globalIdx === selectedIdx ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <Icon className="h-4 w-4" style={{ color: 'var(--accent-text)' }} />
                    <span>{action.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {slugCandidate && (
            <button
              type="button"
              onClick={() => {
                onCreateNote(slugCandidate);
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm cursor-pointer"
              style={{
                backgroundColor:
                  selectedIdx === results.length + actions.length
                    ? 'var(--accent-soft)'
                    : 'transparent',
                color: 'var(--accent-text)',
              }}
            >
              <Plus className="h-4 w-4" />
              <span>
                Create Evergreen Note <code className="font-code">[[{slugCandidate}]]</code>
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
