import {
  FLOW_STATE_META,
  type BacklinkRef,
  type EnergyLevel,
  type EntrySummary,
  type EvergreenNote,
  type FlowState,
  type JournalFrontmatter,
  type JournalOverviewStats,
  type SparkItem,
  type SparkKind,
} from '@shared/types';
import { computeEntryStats } from '@shared/markdown';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  Eye,
  FileCode2,
  FileText,
  Hash,
  HelpCircle,
  Link2,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeft,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CommandPalette } from './components/CommandPalette';
import { FlowTimer } from './components/FlowTimer';
import { HeatmapCalendar } from './components/HeatmapCalendar';
import { MarkdownEditor } from './components/MarkdownEditor';
import { MarkdownPreview } from './components/MarkdownPreview';
import { SketchModal } from './components/SketchModal';
import { SparksDrawer } from './components/SparksDrawer';
import { StudioGuideModal } from './components/StudioGuideModal';
import { api } from './lib/api';
import { CREATIVE_PROMPTS } from './lib/creativePrompts';

type ViewMode = 'edit' | 'split' | 'preview';
type ActiveDoc = { kind: 'entry'; date: string } | { kind: 'note'; slug: string };

function getLocalToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDate(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

export default function App() {
  const today = useMemo(() => getLocalToday(), []);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('journal-theme') as 'dark' | 'light') || 'dark';
  });
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [rightTab, setRightTab] = useState<'links' | 'sparks'>('links');
  const [guideOpen, setGuideOpen] = useState(false);

  const [activeDoc, setActiveDoc] = useState<ActiveDoc>({ kind: 'entry', date: today });
  const [entries, setEntries] = useState<EntrySummary[]>([]);
  const [notes, setNotes] = useState<EvergreenNote[]>([]);
  const [stats, setStats] = useState<JournalOverviewStats>({
    totalEntries: 0,
    totalWords: 0,
    currentStreak: 0,
    longestStreak: 0,
    totalShipped: 0,
    allTags: [],
    heatmap: [],
  });
  const [sparks, setSparks] = useState<SparkItem[]>([]);
  const [backlinks, setBacklinks] = useState<BacklinkRef[]>([]);
  const [selectedTagFilter, setSelectedTagFilter] = useState<string | null>(null);

  // Active editor buffer
  const [frontmatter, setFrontmatter] = useState<JournalFrontmatter>({
    date: today,
    title: '',
    energy: 3,
    flow: 'building',
    tags: [],
    focus: '',
    shipped: [],
  });
  const [noteMeta, setNoteMeta] = useState<{ title: string; tags: string[] }>({
    title: '',
    tags: [],
  });
  const [body, setBody] = useState('');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'dirty' | 'saving'>('saved');

  // Interactive inputs
  const [tagDraft, setTagDraft] = useState('');
  const [shippedDraft, setShippedDraft] = useState('');
  const [promptIndex, setPromptIndex] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sketchOpen, setSketchOpen] = useState(false);
  const [newNoteSlug, setNewNoteSlug] = useState('');
  const [creatingNote, setCreatingNote] = useState(false);

  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const activeDocRef = useRef<ActiveDoc>(activeDoc);
  activeDocRef.current = activeDoc;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
    localStorage.setItem('journal-theme', theme);
  }, [theme]);

  const refreshIndexes = useCallback(async () => {
    const [eRes, nRes, sRes, spRes] = await Promise.all([
      api.listEntries(),
      api.listNotes(),
      api.getStats(today),
      api.listSparks(),
    ]);
    setEntries(eRes.entries);
    setNotes(nRes.notes);
    setStats(sRes);
    setSparks(spRes.sparks);
  }, [today]);

  const loadDocument = useCallback(async (doc: ActiveDoc) => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (doc.kind === 'entry') {
      const [entry, bl] = await Promise.all([
        api.getEntry(doc.date),
        api.getBacklinks(doc.date),
      ]);
      setFrontmatter({
        ...entry.frontmatter,
        shipped: entry.frontmatter.shipped ?? [],
      });
      setBody(entry.body);
      setBacklinks(bl.backlinks);
      setSaveStatus('saved');
    } else {
      let note: EvergreenNote | null = null;
      try {
        note = await api.getNote(doc.slug);
      } catch {
        note = await api.saveNote(doc.slug, {
          title: doc.slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          tags: ['evergreen'],
          body: `# ${doc.slug.replace(/-/g, ' ')}\n\nStart weaving ideas here…\n`,
        });
      }
      const bl = await api.getBacklinks(doc.slug);
      setNoteMeta({ title: note.title, tags: note.tags });
      setBody(note.body);
      setBacklinks(bl.backlinks);
      setSaveStatus('saved');
    }
  }, []);

  useEffect(() => {
    refreshIndexes();
    loadDocument({ kind: 'entry', date: today });
  }, [refreshIndexes, loadDocument, today]);

  const persistCurrent = useCallback(
    async (
      targetDoc: ActiveDoc,
      nextBody: string,
      nextFm: JournalFrontmatter,
      nextNoteMeta: { title: string; tags: string[] },
    ) => {
      setSaveStatus('saving');
      try {
        if (targetDoc.kind === 'entry') {
          await api.saveEntry(targetDoc.date, {
            frontmatter: nextFm,
            body: nextBody,
          });
        } else {
          await api.saveNote(targetDoc.slug, {
            title: nextNoteMeta.title,
            tags: nextNoteMeta.tags,
            body: nextBody,
          });
        }
        await refreshIndexes();
        const bl = await api.getBacklinks(
          targetDoc.kind === 'entry' ? targetDoc.date : targetDoc.slug,
        );
        setBacklinks(bl.backlinks);
        setSaveStatus('saved');
      } catch (err) {
        console.error('Save failed:', err);
        setSaveStatus('dirty');
      }
    },
    [refreshIndexes],
  );

  const scheduleAutosave = useCallback(
    (
      nextBody: string,
      nextFm: JournalFrontmatter,
      nextNoteMeta: { title: string; tags: string[] },
    ) => {
      setSaveStatus('dirty');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      const snapshotDoc = activeDocRef.current;
      saveTimerRef.current = window.setTimeout(() => {
        persistCurrent(snapshotDoc, nextBody, nextFm, nextNoteMeta);
      }, 450);
    },
    [persistCurrent],
  );

  const switchDoc = async (nextDoc: ActiveDoc) => {
    if (saveStatus === 'dirty') {
      await persistCurrent(activeDoc, body, frontmatter, noteMeta);
    }
    setActiveDoc(nextDoc);
    await loadDocument(nextDoc);
  };

  // Global keyboard shortcuts (Cmd+K command palette, Cmd+\ Zen mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        setZenMode((z) => !z);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleBodyChange = (next: string) => {
    setBody(next);
    scheduleAutosave(next, frontmatter, noteMeta);
  };

  const handleFrontmatterPatch = (patch: Partial<JournalFrontmatter>) => {
    const nextFm = { ...frontmatter, ...patch };
    setFrontmatter(nextFm);
    scheduleAutosave(body, nextFm, noteMeta);
  };

  const handleNoteMetaPatch = (patch: Partial<{ title: string; tags: string[] }>) => {
    const nextMeta = { ...noteMeta, ...patch };
    setNoteMeta(nextMeta);
    scheduleAutosave(body, frontmatter, nextMeta);
  };

  const insertIntoBody = (snippet: string) => {
    const el = editorRef.current;
    if (el && viewMode !== 'preview') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const prefix = start > 0 && body[start - 1] !== '\n' ? '\n' : '';
      const next = body.slice(0, start) + prefix + snippet + body.slice(end);
      handleBodyChange(next);
      window.requestAnimationFrame(() => {
        el.focus();
        const pos = start + prefix.length + snippet.length;
        el.setSelectionRange(pos, pos);
      });
    } else {
      const sep = body.endsWith('\n') || !body ? '' : '\n\n';
      handleBodyChange(`${body}${sep}${snippet}`);
    }
  };

  const handleOpenWikiLink = (target: string) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(target)) {
      switchDoc({ kind: 'entry', date: target });
    } else {
      const slug = target
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (slug) switchDoc({ kind: 'note', slug });
    }
  };

  const handleCreateNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = newNoteSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!slug) return;
    setNewNoteSlug('');
    setCreatingNote(false);
    await switchDoc({ kind: 'note', slug });
  };

  const handleDeleteCurrent = async () => {
    if (activeDoc.kind === 'entry') {
      await api.deleteEntry(activeDoc.date);
      await refreshIndexes();
      await loadDocument(activeDoc);
    } else {
      await api.deleteNote(activeDoc.slug);
      await refreshIndexes();
      await switchDoc({ kind: 'entry', date: today });
    }
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = tagDraft.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '-');
    if (!clean) return;
    if (activeDoc.kind === 'entry') {
      const nextTags = Array.from(new Set([...frontmatter.tags, clean]));
      handleFrontmatterPatch({ tags: nextTags });
    } else {
      const nextTags = Array.from(new Set([...noteMeta.tags, clean]));
      handleNoteMetaPatch({ tags: nextTags });
    }
    setTagDraft('');
  };

  const handleAddShipped = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = shippedDraft.trim();
    if (!clean) return;
    const nextShipped = [...(frontmatter.shipped ?? []), clean];
    handleFrontmatterPatch({ shipped: nextShipped });
    setShippedDraft('');
  };

  const liveStats = useMemo(() => computeEntryStats(body), [body]);

  const linkSuggestions = useMemo(() => {
    const items: Array<{ id: string; label: string; kind: 'entry' | 'note' }> = [];
    for (const n of notes) {
      items.push({ id: n.slug, label: n.title, kind: 'note' });
    }
    for (const e of entries) {
      items.push({ id: e.date, label: `${e.date} — ${e.title}`, kind: 'entry' });
    }
    return items;
  }, [entries, notes]);

  const filteredEntries = useMemo(() => {
    if (!selectedTagFilter) return entries;
    return entries.filter((e) => e.tags.includes(selectedTagFilter));
  }, [entries, selectedTagFilter]);

  const currentPrompt = CREATIVE_PROMPTS[promptIndex % CREATIVE_PROMPTS.length];

  const showLeft = !zenMode && leftOpen;
  const showRight = !zenMode && rightOpen;

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Top Studio Header */}
      <header
        className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex items-center gap-2">
          {!zenMode && (
            <button
              type="button"
              onClick={() => setLeftOpen((o) => !o)}
              className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              title="Toggle Navigation Rail"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          )}

          <div className="flex items-center gap-2">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg border font-code text-xs font-bold"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                color: 'var(--accent-text)',
              }}
            >
              .md
            </div>
            <div className="leading-tight whitespace-nowrap">
              <span className="font-semibold tracking-tight text-sm">journal.md</span>
              <span
                className="ml-2 hidden xl:inline font-code text-[11px]"
                style={{ color: 'var(--text-muted)' }}
              >
                creative dev studio
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="ml-1 hidden sm:flex min-w-[140px] xl:min-w-[200px] items-center justify-between gap-2 rounded-lg border px-2.5 py-1 text-xs transition-colors hover:border-amber-500/50 cursor-pointer whitespace-nowrap"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-muted)',
            }}
          >
            <span className="flex items-center gap-1.5 truncate">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Search…</span>
            </span>
            <kbd
              className="shrink-0 rounded border px-1 py-0.5 font-code text-[10px]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Center View Mode Switcher */}
        <div
          className="flex items-center rounded-lg border p-0.5 text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-elevated)',
          }}
        >
          {(
            [
              { id: 'edit', label: 'Write', icon: FileCode2 },
              { id: 'split', label: 'Split', icon: Columns2 },
              { id: 'preview', label: 'Read', icon: Eye },
            ] as const
          ).map((mode) => {
            const Icon = mode.icon;
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{mode.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Controls: Flow Timer, Save Badge, Theme, Zen, Guide, Right Inspector */}
        <div className="flex items-center gap-1.5">
          <FlowTimer />

          <span
            className="hidden xl:inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-code text-[11px] whitespace-nowrap shrink-0"
            style={{
              color:
                saveStatus === 'saved'
                  ? 'var(--text-muted)'
                  : saveStatus === 'saving'
                    ? 'var(--accent-text)'
                    : '#f59e0b',
            }}
          >
            {saveStatus === 'saved' && <Check className="h-3 w-3 text-emerald-400" />}
            {saveStatus === 'saved'
              ? 'Synced .md'
              : saveStatus === 'saving'
                ? 'Saving…'
                : 'Unsaved'}
          </span>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
            title="Toggle Dark / Studio Paper Theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setZenMode((z) => !z)}
            className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer"
            style={{
              color: zenMode ? 'var(--accent-text)' : 'var(--text-secondary)',
            }}
            title="Toggle Zen Focus Mode (Cmd+\)"
          >
            {zenMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
            title="Studio Guide — What everything does"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          {!zenMode && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (rightOpen && rightTab === 'sparks') {
                    setRightOpen(false);
                  } else {
                    setRightTab('sparks');
                    setRightOpen(true);
                  }
                }}
                className="flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  borderColor:
                    rightOpen && rightTab === 'sparks'
                      ? 'var(--accent)'
                      : 'var(--border-subtle)',
                  backgroundColor:
                    rightOpen && rightTab === 'sparks'
                      ? 'var(--accent-soft)'
                      : 'var(--bg-elevated)',
                  color:
                    rightOpen && rightTab === 'sparks'
                      ? 'var(--accent-text)'
                      : 'var(--text-secondary)',
                }}
                title="Open Sparks Idea Inbox"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden md:inline">Sparks</span>
                <span className="font-code text-[10px] opacity-80">({sparks.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (rightOpen && rightTab === 'links') {
                    setRightOpen(false);
                  } else {
                    setRightTab('links');
                    setRightOpen(true);
                  }
                }}
                className="flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  borderColor:
                    rightOpen && rightTab === 'links'
                      ? 'var(--accent)'
                      : 'var(--border-subtle)',
                  backgroundColor:
                    rightOpen && rightTab === 'links'
                      ? 'var(--accent-soft)'
                      : 'var(--bg-elevated)',
                  color:
                    rightOpen && rightTab === 'links'
                      ? 'var(--accent-text)'
                      : 'var(--text-secondary)',
                }}
                title="Open Studio Telemetry, Prompts & Backlinks"
              >
                <Link2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden md:inline">Graph</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main 3-Pane Studio */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Navigation & Heatmap Rail */}
        {showLeft && (
          <aside
            className="flex w-64 shrink-0 flex-col border-r overflow-y-auto p-2.5 space-y-3"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <HeatmapCalendar
              heatmap={stats.heatmap}
              selectedDate={activeDoc.kind === 'entry' ? activeDoc.date : ''}
              today={today}
              currentStreak={stats.currentStreak}
              longestStreak={stats.longestStreak}
              totalShipped={stats.totalShipped}
              onSelectDate={(d) => switchDoc({ kind: 'entry', date: d })}
            />

            {/* Daily Logs List */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span
                  className="font-code text-[11px] uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Daily Logs
                </span>
                <button
                  type="button"
                  onClick={() => switchDoc({ kind: 'entry', date: today })}
                  className="font-code text-[11px] hover:underline cursor-pointer"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Today
                </button>
              </div>

              {selectedTagFilter && (
                <div
                  className="flex items-center justify-between rounded-lg px-2 py-1 text-xs"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <span className="font-code">#{selectedTagFilter}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedTagFilter(null)}
                    className="text-[11px] underline cursor-pointer"
                  >
                    clear
                  </button>
                </div>
              )}

              <div className="space-y-1">
                {filteredEntries.map((entry) => {
                  const isActive =
                    activeDoc.kind === 'entry' && activeDoc.date === entry.date;
                  return (
                    <button
                      key={entry.date}
                      type="button"
                      onClick={() => switchDoc({ kind: 'entry', date: entry.date })}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer"
                      style={{
                        borderColor: isActive ? 'var(--accent)' : 'transparent',
                        backgroundColor: isActive
                          ? 'var(--accent-soft)'
                          : 'var(--bg-elevated)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-code text-[11px] font-medium"
                          style={{
                            color: isActive ? 'var(--accent-text)' : 'var(--text-muted)',
                          }}
                        >
                          {entry.date}
                        </span>
                        <span className="text-xs" title={FLOW_STATE_META[entry.flow].label}>
                          {FLOW_STATE_META[entry.flow].emoji}
                        </span>
                      </div>
                      <div className="truncate text-xs font-semibold mt-0.5">
                        {entry.title}
                      </div>
                      <div
                        className="mt-1 flex items-center gap-2 font-code text-[10px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span>{entry.wordCount}w</span>
                        {entry.codeBlockCount > 0 && (
                          <span>{entry.codeBlockCount} code</span>
                        )}
                        {entry.shippedCount > 0 && (
                          <span style={{ color: 'var(--accent-text)' }}>
                            🚀 {entry.shippedCount}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Evergreen Notes */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span
                  className="font-code text-[11px] uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Evergreen Notes
                </span>
                <button
                  type="button"
                  onClick={() => setCreatingNote((v) => !v)}
                  className="rounded p-0.5 hover:bg-white/10 cursor-pointer"
                  style={{ color: 'var(--accent-text)' }}
                  title="New Evergreen Note"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {creatingNote && (
                <form onSubmit={handleCreateNoteSubmit} className="flex gap-1">
                  <input
                    autoFocus
                    value={newNoteSlug}
                    onChange={(e) => setNewNoteSlug(e.target.value)}
                    placeholder="slug-name"
                    className="min-w-0 flex-1 rounded-lg border px-2 py-1 font-code text-xs focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-strong)',
                    }}
                  />
                  <button
                    type="submit"
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-black cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Go
                  </button>
                </form>
              )}

              <div className="space-y-1">
                {notes.map((note) => {
                  const isActive =
                    activeDoc.kind === 'note' && activeDoc.slug === note.slug;
                  return (
                    <button
                      key={note.slug}
                      type="button"
                      onClick={() => switchDoc({ kind: 'note', slug: note.slug })}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isActive
                          ? 'var(--accent-soft)'
                          : 'transparent',
                        color: isActive ? 'var(--accent-text)' : 'var(--text-secondary)',
                      }}
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate font-medium">{note.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tags Cloud */}
            {stats.allTags.length > 0 && (
              <div className="space-y-1.5">
                <div
                  className="px-1 font-code text-[11px] uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Topics & Stack
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {stats.allTags.slice(0, 14).map((item) => {
                    const active = selectedTagFilter === item.tag;
                    return (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() =>
                          setSelectedTagFilter((prev) =>
                            prev === item.tag ? null : item.tag,
                          )
                        }
                        className="rounded-full border px-2 py-0.5 font-code text-[11px] transition-colors cursor-pointer"
                        style={{
                          borderColor: active
                            ? 'var(--accent)'
                            : 'var(--border-subtle)',
                          backgroundColor: active
                            ? 'var(--accent-soft)'
                            : 'var(--bg-elevated)',
                          color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                        }}
                      >
                        #{item.tag} <span className="opacity-60">{item.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Center Document Canvas */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Document Metadata & Ritual Bar */}
          <div
            className="shrink-0 border-b px-5 py-3 space-y-2.5"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            {activeDoc.kind === 'entry' ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Date Navigation */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        switchDoc({
                          kind: 'entry',
                          date: shiftDate(activeDoc.date, -1),
                        })
                      }
                      className="rounded-lg border p-1 hover:bg-white/5 cursor-pointer"
                      style={{ borderColor: 'var(--border-subtle)' }}
                      title="Previous day"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>

                    <div
                      className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-code text-xs"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: 'var(--bg-elevated)',
                      }}
                    >
                      <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--accent-text)' }} />
                      <input
                        type="date"
                        value={activeDoc.date}
                        onChange={(e) => {
                          if (e.target.value) {
                            switchDoc({ kind: 'entry', date: e.target.value });
                          }
                        }}
                        className="bg-transparent font-code text-xs focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        switchDoc({
                          kind: 'entry',
                          date: shiftDate(activeDoc.date, 1),
                        })
                      }
                      className="rounded-lg border p-1 hover:bg-white/5 cursor-pointer"
                      style={{ borderColor: 'var(--border-subtle)' }}
                      title="Next day"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>

                    {activeDoc.date !== today && (
                      <button
                        type="button"
                        onClick={() => switchDoc({ kind: 'entry', date: today })}
                        className="rounded-lg px-2 py-1 font-code text-[11px] font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        Today
                      </button>
                    )}
                  </div>

                  {/* Energy Meter + Flow State + Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="flex items-center gap-1 rounded-lg border px-2 py-1 text-xs"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: 'var(--bg-elevated)',
                      }}
                      title="Creative Energy Level (1-5)"
                    >
                      <Zap className="h-3.5 w-3.5" style={{ color: 'var(--accent-text)' }} />
                      <span className="font-code text-[11px] mr-1" style={{ color: 'var(--text-muted)' }}>
                        Energy
                      </span>
                      {([1, 2, 3, 4, 5] as EnergyLevel[]).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => handleFrontmatterPatch({ energy: lvl })}
                          className="h-3.5 w-2 rounded-sm transition-all cursor-pointer"
                          style={{
                            backgroundColor:
                              lvl <= frontmatter.energy
                                ? 'var(--accent)'
                                : 'var(--border-strong)',
                          }}
                          aria-label={`Energy ${lvl}`}
                        />
                      ))}
                    </div>

                    <select
                      value={frontmatter.flow}
                      onChange={(e) =>
                        handleFrontmatterPatch({ flow: e.target.value as FlowState })
                      }
                      className="rounded-lg border px-2.5 py-1 text-xs font-medium focus:outline-none cursor-pointer"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {(Object.keys(FLOW_STATE_META) as FlowState[]).map((key) => (
                        <option key={key} value={key}>
                          {FLOW_STATE_META[key].emoji} {FLOW_STATE_META[key].label}
                        </option>
                      ))}
                    </select>

                    <a
                      href={`/api/export/${activeDoc.date}`}
                      className="rounded-lg border p-1.5 hover:bg-white/5"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                      title="Export raw .md file"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>

                    <button
                      type="button"
                      onClick={handleDeleteCurrent}
                      className="rounded-lg border p-1.5 hover:bg-red-500/10 cursor-pointer"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-muted)',
                      }}
                      title="Reset / Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Title + Focus */}
                <div className="space-y-1">
                  <input
                    value={frontmatter.title}
                    onChange={(e) => handleFrontmatterPatch({ title: e.target.value })}
                    placeholder="Title your creative log…"
                    className="w-full bg-transparent font-editorial text-2xl sm:text-[1.75rem] leading-tight tracking-tight focus:outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  />
                  <div className="flex items-center gap-2 text-xs">
                    <Terminal className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                    <input
                      value={frontmatter.focus ?? ''}
                      onChange={(e) => handleFrontmatterPatch({ focus: e.target.value })}
                      placeholder="North Star focus: What single slice makes today a win?"
                      className="w-full bg-transparent text-xs focus:outline-none"
                      style={{ color: 'var(--text-secondary)' }}
                    />
                  </div>
                </div>

                {/* Tags & Shipped Wins Rows */}
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="font-code text-[10px] uppercase tracking-wider w-14 shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Tags
                    </span>
                    {frontmatter.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-code text-[11px]"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() =>
                            handleFrontmatterPatch({
                              tags: frontmatter.tags.filter((t) => t !== tag),
                            })
                          }
                          className="opacity-60 hover:opacity-100 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <form onSubmit={handleAddTag} className="inline-flex items-center">
                      <Hash className="h-3 w-3 mr-0.5" style={{ color: 'var(--text-muted)' }} />
                      <input
                        value={tagDraft}
                        onChange={(e) => setTagDraft(e.target.value)}
                        placeholder="add tag…"
                        className="w-20 bg-transparent font-code text-[11px] focus:outline-none"
                        style={{ color: 'var(--text-secondary)' }}
                      />
                    </form>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="font-code text-[10px] uppercase tracking-wider w-14 shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Shipped
                    </span>
                    {(frontmatter.shipped ?? []).map((win, idx) => (
                      <span
                        key={`${win}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]"
                        style={{
                          borderColor: 'color-mix(in srgb, var(--accent) 40%, transparent)',
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        🚀 {win}
                        <button
                          type="button"
                          onClick={() =>
                            handleFrontmatterPatch({
                              shipped: (frontmatter.shipped ?? []).filter(
                                (_w, i) => i !== idx,
                              ),
                            })
                          }
                          className="opacity-70 hover:opacity-100 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <form onSubmit={handleAddShipped} className="inline-flex items-center gap-1">
                      <Rocket className="h-3 w-3" style={{ color: 'var(--accent-text)' }} />
                      <input
                        value={shippedDraft}
                        onChange={(e) => setShippedDraft(e.target.value)}
                        placeholder="+ log a win/ship…"
                        className="w-32 bg-transparent text-[11px] focus:outline-none"
                        style={{ color: 'var(--text-secondary)' }}
                      />
                    </form>
                  </div>
                </div>
              </>
            ) : (
              /* Evergreen Note Header */
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-code text-[11px]"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Evergreen Note · [[{activeDoc.slug}]]
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => switchDoc({ kind: 'entry', date: today })}
                      className="rounded-lg border px-2.5 py-1 text-xs cursor-pointer"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      Back to Today
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteCurrent}
                      className="rounded-lg border p-1.5 hover:bg-red-500/10 cursor-pointer"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-muted)',
                      }}
                      title="Delete evergreen note"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  value={noteMeta.title}
                  onChange={(e) => handleNoteMetaPatch({ title: e.target.value })}
                  placeholder="Evergreen note title…"
                  className="w-full bg-transparent font-editorial text-2xl sm:text-[1.75rem] leading-tight focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Editor / Preview Split Canvas */}
          <div className="flex min-h-0 flex-1">
            {(viewMode === 'edit' || viewMode === 'split') && (
              <div
                className={`min-h-0 min-w-0 flex-1 ${
                  viewMode === 'split' ? 'border-r' : ''
                }`}
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <MarkdownEditor
                  value={body}
                  onChange={handleBodyChange}
                  onSaveNow={() =>
                    persistCurrent(activeDoc, body, frontmatter, noteMeta)
                  }
                  onCycleViewMode={() =>
                    setViewMode((m) =>
                      m === 'edit' ? 'split' : m === 'split' ? 'preview' : 'edit',
                    )
                  }
                  onOpenSketch={() => setSketchOpen(true)}
                  onInsertCreativePrompt={() => {
                    const p = CREATIVE_PROMPTS[promptIndex % CREATIVE_PROMPTS.length];
                    insertIntoBody(
                      `> [!IDEA] ${p.category} Spark\n> ${p.prompt}\n\n`,
                    );
                    setPromptIndex((i) => (i + 1) % CREATIVE_PROMPTS.length);
                  }}
                  linkSuggestions={linkSuggestions}
                  editorRef={editorRef}
                />
              </div>
            )}

            {(viewMode === 'preview' || viewMode === 'split') && (
              <div
                className="min-h-0 min-w-0 flex-1 overflow-hidden"
                style={{ backgroundColor: 'var(--bg-canvas)' }}
              >
                <MarkdownPreview
                  markdown={body}
                  onChangeMarkdown={handleBodyChange}
                  onOpenWikiLink={handleOpenWikiLink}
                  onSelectTag={(tag) => {
                    setSelectedTagFilter(tag);
                    setLeftOpen(true);
                  }}
                />
              </div>
            )}
          </div>
        </main>

        {/* Right Studio Telemetry, Sparks & Backlinks Rail */}
        {showRight && (
          <aside
            className="hidden lg:flex w-80 shrink-0 flex-col border-l overflow-hidden"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <div
              className="grid grid-cols-2 border-b text-xs font-medium"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setRightTab('links')}
                className="py-2.5 transition-colors cursor-pointer"
                style={{
                  borderBottom:
                    rightTab === 'links' ? '2px solid var(--accent)' : '2px solid transparent',
                  color:
                    rightTab === 'links' ? 'var(--accent-text)' : 'var(--text-muted)',
                }}
              >
                Studio & Graph
              </button>
              <button
                type="button"
                onClick={() => setRightTab('sparks')}
                className="py-2.5 transition-colors cursor-pointer"
                style={{
                  borderBottom:
                    rightTab === 'sparks' ? '2px solid var(--accent)' : '2px solid transparent',
                  color:
                    rightTab === 'sparks' ? 'var(--accent-text)' : 'var(--text-muted)',
                }}
              >
                Sparks Inbox ({sparks.length})
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3.5 space-y-4">
              {rightTab === 'links' ? (
                <>
                  {/* Creative Spark Prompt Card */}
                  <div
                    className="rounded-xl border p-3 space-y-2"
                    style={{
                      borderColor: 'color-mix(in srgb, var(--accent) 30%, var(--border-subtle))',
                      backgroundColor: 'var(--accent-soft)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="inline-flex items-center gap-1 font-code text-[10px] uppercase tracking-wider font-semibold"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        <Sparkles className="h-3 w-3" />
                        {currentPrompt.category} Spark
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPromptIndex((i) => (i + 1) % CREATIVE_PROMPTS.length)
                        }
                        className="rounded p-1 hover:bg-black/15 cursor-pointer"
                        style={{ color: 'var(--accent-text)' }}
                        title="Next creative prompt"
                      >
                        <RefreshCw className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                      {currentPrompt.prompt}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        insertIntoBody(
                          `> [!IDEA] ${currentPrompt.category}\n> ${currentPrompt.prompt}\n\n`,
                        )
                      }
                      className="font-code text-[11px] font-medium hover:underline cursor-pointer"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      + Insert prompt into entry
                    </button>
                  </div>

                  {/* Entry Telemetry */}
                  <div
                    className="rounded-xl border p-3 space-y-2"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <div
                      className="font-code text-[10px] uppercase tracking-wider"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Entry Telemetry
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div>
                        <div className="font-code text-sm font-semibold">
                          {liveStats.wordCount}
                        </div>
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          Words
                        </div>
                      </div>
                      <div>
                        <div className="font-code text-sm font-semibold">
                          {liveStats.readingMinutes}m
                        </div>
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          Read
                        </div>
                      </div>
                      <div>
                        <div className="font-code text-sm font-semibold">
                          {liveStats.codeBlockCount}
                        </div>
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          Code
                        </div>
                      </div>
                    </div>

                    {liveStats.taskTotal > 0 && (
                      <div className="pt-1 space-y-1">
                        <div
                          className="flex justify-between font-code text-[10px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <span>Checklist Progress</span>
                          <span>
                            {liveStats.taskDone}/{liveStats.taskTotal}
                          </span>
                        </div>
                        <div
                          className="h-1.5 w-full rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--border-subtle)' }}
                        >
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${Math.round(
                                (liveStats.taskDone / liveStats.taskTotal) * 100,
                              )}%`,
                              backgroundColor: 'var(--accent)',
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Outgoing WikiLinks */}
                  <div className="space-y-1.5">
                    <div
                      className="font-code text-[11px] uppercase tracking-wider"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Outgoing Links ({liveStats.wikiLinks.length})
                    </div>
                    {liveStats.wikiLinks.length === 0 ? (
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Use <code className="font-code">[[note-slug]]</code> to connect ideas.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {liveStats.wikiLinks.map((link) => (
                          <button
                            key={link}
                            type="button"
                            onClick={() => handleOpenWikiLink(link)}
                            className="wikilink-chip"
                          >
                            ↗ {link}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Bidirectional Backlinks */}
                  <div className="space-y-2">
                    <div
                      className="flex items-center gap-1.5 font-code text-[11px] uppercase tracking-wider"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Backlinks ({backlinks.length})
                    </div>
                    {backlinks.length === 0 ? (
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        No other entries link here yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {backlinks.map((bl) => (
                          <button
                            key={`${bl.sourceType}-${bl.sourceId}`}
                            type="button"
                            onClick={() =>
                              bl.sourceType === 'entry'
                                ? switchDoc({ kind: 'entry', date: bl.sourceId })
                                : switchDoc({ kind: 'note', slug: bl.sourceId })
                            }
                            className="w-full rounded-xl border p-2.5 text-left transition-colors hover:border-amber-500/50 cursor-pointer"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-elevated)',
                            }}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                              <span className="truncate">{bl.sourceTitle}</span>
                              <span
                                className="font-code text-[10px] shrink-0"
                                style={{ color: 'var(--accent-text)' }}
                              >
                                {bl.sourceId}
                              </span>
                            </div>
                            <p
                              className="mt-1 line-clamp-2 text-[11px]"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {bl.context}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <SparksDrawer
                  sparks={sparks}
                  onAddSpark={async (payload: {
                    kind: SparkKind;
                    content: string;
                    language?: string;
                    tags: string[];
                  }) => {
                    await api.addSpark(payload);
                    await refreshIndexes();
                  }}
                  onInsertSpark={(spark) => {
                    const block =
                      spark.kind === 'snippet'
                        ? `\`\`\`${spark.language || 'ts'}\n${spark.content}\n\`\`\`\n`
                        : spark.kind === 'quote'
                          ? `> ${spark.content}\n`
                          : `- **${spark.kind.toUpperCase()}:** ${spark.content}\n`;
                    insertIntoBody(block);
                  }}
                  onDeleteSpark={async (id) => {
                    await api.deleteSpark(id);
                    await refreshIndexes();
                  }}
                />
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Command Palette & SVG Sketchpad Modals */}
      <CommandPalette
        open={paletteOpen}
        theme={theme}
        today={today}
        onClose={() => setPaletteOpen(false)}
        onOpenDate={(d) => switchDoc({ kind: 'entry', date: d })}
        onOpenNote={(slug) => switchDoc({ kind: 'note', slug })}
        onCreateNote={(slug) => switchDoc({ kind: 'note', slug })}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onToggleZen={() => setZenMode((z) => !z)}
        onOpenSketch={() => setSketchOpen(true)}
        onInsertPrompt={() => {
          const p = CREATIVE_PROMPTS[promptIndex % CREATIVE_PROMPTS.length];
          insertIntoBody(`> [!IDEA] ${p.category}\n> ${p.prompt}\n\n`);
        }}
      />

      <SketchModal
        open={sketchOpen}
        onClose={() => setSketchOpen(false)}
        onSaveSvg={async (svg) => {
          const { url } = await api.saveSketch(svg);
          insertIntoBody(`\n![Creative Sketch](${url})\n`);
        }}
      />

      <StudioGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
