import type { SparkItem, SparkKind } from '@shared/types';
import { ArrowDownLeft, Bug, Code2, Lightbulb, Plus, Quote, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface SparksDrawerProps {
  sparks: SparkItem[];
  onAddSpark: (payload: {
    kind: SparkKind;
    content: string;
    language?: string;
    tags: string[];
  }) => Promise<void>;
  onInsertSpark: (spark: SparkItem) => void;
  onDeleteSpark: (id: string) => Promise<void>;
}

const KIND_META: Record<SparkKind, { label: string; icon: typeof Lightbulb }> = {
  idea: { label: 'Idea', icon: Lightbulb },
  snippet: { label: 'Snippet', icon: Code2 },
  quote: { label: 'Quote', icon: Quote },
  bug: { label: 'Bug', icon: Bug },
  sketch: { label: 'Sketch', icon: Lightbulb },
};

export function SparksDrawer({
  sparks,
  onAddSpark,
  onInsertSpark,
  onDeleteSpark,
}: SparksDrawerProps) {
  const [kind, setKind] = useState<SparkKind>('idea');
  const [content, setContent] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [language, setLanguage] = useState('ts');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || submitting) return;
    setSubmitting(true);
    try {
      const tags = tagsRaw
        .split(/[,\s]+/)
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);
      await onAddSpark({
        kind,
        content: content.trim(),
        language: kind === 'snippet' ? language : undefined,
        tags,
      });
      setContent('');
      setTagsRaw('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border p-2.5 space-y-2"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-elevated)',
        }}
      >
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            {(['idea', 'snippet', 'quote', 'bug'] as SparkKind[]).map((k) => {
              const Icon = KIND_META[k].icon;
              const active = kind === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                  }}
                >
                  <Icon className="h-3 w-3" />
                  {KIND_META[k].label}
                </button>
              );
            })}
          </div>
          {kind === 'snippet' && (
            <input
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              placeholder="lang"
              title="Code language (e.g. ts, py, glsl)"
              className="w-12 rounded-md border px-1.5 py-0.5 text-center text-[11px] font-code focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-text)',
              }}
            />
          )}
        </div>

        <textarea
          rows={kind === 'snippet' ? 3 : 2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={
            kind === 'snippet'
              ? 'Paste a quick code snippet…'
              : 'Capture a fleeting creative spark…'
          }
          className="w-full resize-none rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none font-code"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />

        <div className="flex items-center gap-1.5">
          <input
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="tags (e.g. shaders, dx)"
            className="min-w-0 flex-1 rounded-lg border px-2 py-1 text-[11px] focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="submit"
            disabled={!content.trim() || submitting}
            className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-black disabled:opacity-40 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="h-3 w-3" />
            Save
          </button>
        </div>
      </form>

      <div className="space-y-2">
        {sparks.map((spark) => {
          const Icon = KIND_META[spark.kind]?.icon ?? Lightbulb;
          return (
            <div
              key={spark.id}
              className="group rounded-xl border p-2.5 text-xs space-y-1.5 transition-colors"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1 font-code text-[10px] uppercase tracking-wider"
                  style={{ color: 'var(--accent-text)' }}
                >
                  <Icon className="h-3 w-3" />
                  {spark.kind}
                  {spark.language ? ` · ${spark.language}` : ''}
                </span>
                <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => onInsertSpark(spark)}
                    className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium hover:bg-white/10 cursor-pointer"
                    style={{ color: 'var(--accent-text)' }}
                    title="Promote into current entry"
                  >
                    <ArrowDownLeft className="h-3 w-3" />
                    Insert
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSpark(spark.id)}
                    className="rounded p-0.5 hover:bg-white/10 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    title="Delete spark"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <pre
                className={`whitespace-pre-wrap break-words ${
                  spark.kind === 'snippet' ? 'font-code text-[11px] rounded p-1.5' : 'font-sans'
                }`}
                style={{
                  backgroundColor: spark.kind === 'snippet' ? 'var(--code-bg)' : 'transparent',
                  color: 'var(--text-primary)',
                }}
              >
                {spark.content}
              </pre>

              {spark.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {spark.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full px-1.5 py-0.5 font-code text-[10px]"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
