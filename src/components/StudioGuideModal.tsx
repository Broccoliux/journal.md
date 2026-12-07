import {
  BookOpen,
  Calendar,
  Columns2,
  Flame,
  Hash,
  HelpCircle,
  Keyboard,
  Link2,
  PenTool,
  Rocket,
  Sparkles,
  Timer,
  X,
  Zap,
} from 'lucide-react';

interface StudioGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function StudioGuideModal({ open, onClose }: StudioGuideModalProps) {
  if (!open) return null;

  const sections = [
    {
      icon: Calendar,
      title: 'Left Rail — Rhythm, Logs & Notes',
      items: [
        '98-Day Rhythm Heatmap: Shows your writing streak, best streak, shipped count, and daily intensity. Click any square to jump to that day.',
        'Daily Logs: Your YYYY-MM-DD.md files saved in data/entries/YYYY/.',
        'Evergreen Notes: Long-lived architecture or idea docs (data/notes/*.md) linked across days.',
        'Topics & Stack: Filter logs by any #tag.',
      ],
    },
    {
      icon: Zap,
      title: 'Entry Header — Dev & Creator Rituals',
      items: [
        'Energy (1–5 bars) & Flow State: Track creative energy and mode (Deep Flow, Building, Debugging, Brainstorming, Shipping, Resting).',
        'North Star Focus: One-line intention for today’s main win.',
        'Tags & Shipped Wins: Add #tags for indexing and log concrete wins/ships (counts toward your Shipped total).',
      ],
    },
    {
      icon: Columns2,
      title: 'Center Studio — Write / Split / Read',
      items: [
        'Slash Commands (/): Type / in the editor to insert Code Snippets, ADRs, Bug Traces, Ship Logs, Checklists, Callouts, or an SVG Sketch.',
        'WikiLinks ([[): Type [[ to autocomplete links to any daily log or evergreen note. Click chips in Read mode to jump.',
        'Interactive Checklists: Click checkboxes in Read/Split preview to toggle - [ ] and - [x] directly in Markdown.',
        'SVG Sketchpad (Sketch button): Draw quick architecture boxes or freehand doodles saved as clean .svg files.',
      ],
    },
    {
      icon: Sparkles,
      title: 'Right Inspector — Sparks & Graph',
      items: [
        'Studio & Graph: Shuffled Creative Prompts, live word/code telemetry, outgoing [[links]], and bidirectional Backlinks.',
        'Sparks Inbox: Quick scratchpad for stray ideas, code snippets, or quotes—promote any spark into today’s log in one click.',
        'Flow Timer (Top Bar): 25m Sprint / 50m Deep / 10m Break timer with a soft chime.',
      ],
    },
  ];

  const shortcuts = [
    ['Cmd/Ctrl + K', 'Open Command Palette & Search'],
    ['Cmd/Ctrl + E', 'Cycle Write / Split / Read mode'],
    ['Cmd/Ctrl + \\', 'Toggle Zen Focus Mode'],
    ['Cmd/Ctrl + S', 'Force immediate save to .md'],
    ['/', 'Open block snippet menu in editor'],
    ['[[', 'Autocomplete link to note or date'],
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4" style={{ color: 'var(--accent-text)' }} />
            <h2 className="text-sm font-semibold">journal.md — What Everything Does</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-white/10 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            {sections.map((sec) => {
              const Icon = sec.icon;
              return (
                <div
                  key={sec.title}
                  className="rounded-xl border p-3.5 space-y-2"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Icon className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                    <span>{sec.title}</span>
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {sec.items.map((item) => (
                      <li key={item} className="flex gap-1.5">
                        <span style={{ color: 'var(--accent-text)' }}>•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          <div
            className="rounded-xl border p-3.5 space-y-2.5"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
            }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Keyboard className="h-4 w-4" style={{ color: 'var(--accent-text)' }} />
              <span>Keyboard Shortcuts</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 text-xs">
              {shortcuts.map(([keys, desc]) => (
                <div key={keys} className="flex items-center gap-2">
                  <kbd
                    className="shrink-0 rounded border px-1.5 py-0.5 font-code text-[11px]"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    {keys}
                  </kbd>
                  <span style={{ color: 'var(--text-secondary)' }}>{desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-4 text-[11px] font-code"
            style={{ color: 'var(--text-muted)' }}
          >
            <span className="inline-flex items-center gap-1"><Flame className="h-3 w-3" /> Plaintext .md files in data/</span>
            <span className="inline-flex items-center gap-1"><Rocket className="h-3 w-3" /> Git-friendly YAML frontmatter</span>
            <span className="inline-flex items-center gap-1"><Link2 className="h-3 w-3" /> Live backlinks</span>
            <span className="inline-flex items-center gap-1"><PenTool className="h-3 w-3" /> Vector SVG sketches</span>
            <span className="inline-flex items-center gap-1"><Timer className="h-3 w-3" /> Pomodoro timer</span>
            <span className="inline-flex items-center gap-1"><BookOpen className="h-3 w-3" /> Evergreen notes</span>
            <span className="inline-flex items-center gap-1"><Hash className="h-3 w-3" /> Tag filtering</span>
          </div>
        </div>
      </div>
    </div>
  );
}
