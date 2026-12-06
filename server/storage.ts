import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  buildDefaultEntryBody,
  computeEntryStats,
  extractExcerpt,
  extractInlineTags,
  extractWikiLinks,
  normalizeTag,
  parseMarkdownDocument,
  serializeMarkdownDocument,
} from '../shared/markdown.js';
import type {
  BacklinkRef,
  EntrySummary,
  EvergreenNote,
  JournalEntry,
  JournalFrontmatter,
  JournalOverviewStats,
  SearchResult,
  SparkItem,
  SparkKind,
} from '../shared/types.js';
import { buildSeedData } from './seed.js';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const SKETCH_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export function isValidDateKey(date: string): boolean {
  if (!DATE_REGEX.test(date)) return false;
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function sanitizeSlug(input: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  if (!cleaned || !SLUG_REGEX.test(cleaned)) {
    throw new Error(`Invalid note slug: "${input}"`);
  }
  return cleaned;
}

export function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDaysUtc(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatUtcDate(dt);
}

/**
 * Computes current and longest daily journaling streaks from sorted or unsorted date keys.
 */
export function computeStreaks(
  dateKeys: string[],
  referenceToday: string = formatUtcDate(new Date()),
): { currentStreak: number; longestStreak: number } {
  const uniqueDates = Array.from(new Set(dateKeys)).filter(isValidDateKey).sort();
  if (uniqueDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    if (addDaysUtc(uniqueDates[i - 1], 1) === uniqueDates[i]) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  const dateSet = new Set(uniqueDates);
  const yesterday = addDaysUtc(referenceToday, -1);
  let anchor: string | null = null;
  if (dateSet.has(referenceToday)) {
    anchor = referenceToday;
  } else if (dateSet.has(yesterday)) {
    anchor = yesterday;
  }

  let currentStreak = 0;
  if (anchor) {
    let cursor = anchor;
    while (dateSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysUtc(cursor, -1);
    }
  }

  return { currentStreak, longestStreak };
}

export interface JournalStoreOptions {
  dataDir?: string;
  seedOnEmpty?: boolean;
}

export class JournalStore {
  readonly dataDir: string;
  readonly entriesDir: string;
  readonly notesDir: string;
  readonly sketchesDir: string;
  readonly sparksFile: string;
  private readonly seedOnEmpty: boolean;
  private initPromise: Promise<void> | null = null;

  constructor(options: JournalStoreOptions = {}) {
    this.dataDir = options.dataDir ?? path.resolve(process.cwd(), 'data');
    this.entriesDir = path.join(this.dataDir, 'entries');
    this.notesDir = path.join(this.dataDir, 'notes');
    this.sketchesDir = path.join(this.dataDir, 'sketches');
    this.sparksFile = path.join(this.dataDir, 'sparks.json');
    this.seedOnEmpty = options.seedOnEmpty ?? true;
  }

  async ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.init().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  private async init(): Promise<void> {
    await fs.mkdir(this.entriesDir, { recursive: true });
    await fs.mkdir(this.notesDir, { recursive: true });
    await fs.mkdir(this.sketchesDir, { recursive: true });

    const existingEntries = await this.findAllEntryFiles();
    const existingNotes = await this.findAllNoteFiles();

    if (this.seedOnEmpty && existingEntries.length === 0 && existingNotes.length === 0) {
      const seed = buildSeedData(formatUtcDate(new Date()));
      for (const entry of seed.entries) {
        await this.writeEntryFile(entry.date, entry.frontmatter, entry.body);
      }
      for (const note of seed.notes) {
        await this.writeNoteFile(note.slug, note.title, note.tags, note.body);
      }
      await fs.writeFile(this.sparksFile, JSON.stringify(seed.sparks, null, 2), 'utf8');
    } else {
      try {
        await fs.access(this.sparksFile);
      } catch {
        await fs.writeFile(this.sparksFile, '[]\n', 'utf8');
      }
    }
  }

  private getEntryPath(date: string): string {
    if (!isValidDateKey(date)) {
      throw new Error(`Invalid entry date "${date}". Expected YYYY-MM-DD.`);
    }
    const year = date.slice(0, 4);
    return path.join(this.entriesDir, year, `${date}.md`);
  }

  private getNotePath(slug: string): string {
    const safe = sanitizeSlug(slug);
    return path.join(this.notesDir, `${safe}.md`);
  }

  private async findAllEntryFiles(): Promise<Array<{ date: string; filePath: string }>> {
    const results: Array<{ date: string; filePath: string }> = [];
    let yearDirs: string[];
    try {
      yearDirs = await fs.readdir(this.entriesDir);
    } catch {
      return results;
    }

    for (const year of yearDirs) {
      if (!/^\d{4}$/.test(year)) continue;
      const yearPath = path.join(this.entriesDir, year);
      const stat = await fs.stat(yearPath).catch(() => null);
      if (!stat?.isDirectory()) continue;

      const files = await fs.readdir(yearPath);
      for (const file of files) {
        if (!file.endsWith('.md')) continue;
        const date = file.slice(0, -3);
        if (isValidDateKey(date)) {
          results.push({ date, filePath: path.join(yearPath, file) });
        }
      }
    }

    results.sort((a, b) => b.date.localeCompare(a.date));
    return results;
  }

  private async findAllNoteFiles(): Promise<Array<{ slug: string; filePath: string }>> {
    let files: string[];
    try {
      files = await fs.readdir(this.notesDir);
    } catch {
      return [];
    }

    return files
      .filter((f) => f.endsWith('.md'))
      .map((f) => ({
        slug: f.slice(0, -3),
        filePath: path.join(this.notesDir, f),
      }))
      .sort((a, b) => a.slug.localeCompare(b.slug));
  }

  private async readEntryFromFile(date: string, filePath: string): Promise<JournalEntry> {
    const raw = await fs.readFile(filePath, 'utf8');
    const { frontmatter, body } = parseMarkdownDocument(raw, date);
    const stats = computeEntryStats(body);
    const mergedTags = Array.from(new Set([...frontmatter.tags, ...stats.inlineTags]));
    return {
      date,
      frontmatter: { ...frontmatter, date, tags: mergedTags },
      body,
      raw,
      stats,
      exists: true,
    };
  }

  private async writeEntryFile(
    date: string,
    frontmatter: Partial<JournalFrontmatter>,
    body: string,
  ): Promise<JournalEntry> {
    const filePath = this.getEntryPath(date);
    await fs.mkdir(path.dirname(filePath), { recursive: true });

    const nowIso = new Date().toISOString();
    const inlineTags = extractInlineTags(body);
    const mergedTags = Array.from(
      new Set([
        ...(frontmatter.tags ?? []).map(normalizeTag).filter(Boolean),
        ...inlineTags,
      ]),
    );

    const fullFm: JournalFrontmatter = {
      date,
      title: frontmatter.title?.trim() || `Log ${date}`,
      energy: frontmatter.energy ?? 3,
      flow: frontmatter.flow ?? 'building',
      tags: mergedTags,
      focus: frontmatter.focus?.trim() || undefined,
      shipped: (frontmatter.shipped ?? []).map((s) => s.trim()).filter(Boolean),
      mood: frontmatter.mood?.trim() || undefined,
      updatedAt: frontmatter.updatedAt ?? nowIso,
    };

    const raw = serializeMarkdownDocument(fullFm, body);
    await fs.writeFile(filePath, raw, 'utf8');
    return {
      date,
      frontmatter: fullFm,
      body,
      raw,
      stats: computeEntryStats(body),
      exists: true,
    };
  }

  async listEntries(): Promise<EntrySummary[]> {
    await this.ensureInitialized();
    const files = await this.findAllEntryFiles();
    const summaries: EntrySummary[] = [];

    for (const { date, filePath } of files) {
      const entry = await this.readEntryFromFile(date, filePath);
      summaries.push({
        date: entry.date,
        title: entry.frontmatter.title,
        energy: entry.frontmatter.energy,
        flow: entry.frontmatter.flow,
        tags: entry.frontmatter.tags,
        focus: entry.frontmatter.focus,
        shippedCount: entry.frontmatter.shipped?.length ?? 0,
        wordCount: entry.stats.wordCount,
        codeBlockCount: entry.stats.codeBlockCount,
        taskTotal: entry.stats.taskTotal,
        taskDone: entry.stats.taskDone,
        wikiLinks: entry.stats.wikiLinks,
        excerpt: extractExcerpt(entry.body),
        updatedAt: entry.frontmatter.updatedAt,
      });
    }

    return summaries;
  }

  async getEntry(date: string): Promise<JournalEntry> {
    await this.ensureInitialized();
    const filePath = this.getEntryPath(date);
    try {
      return await this.readEntryFromFile(date, filePath);
    } catch {
      const body = buildDefaultEntryBody(date);
      const frontmatter: JournalFrontmatter = {
        date,
        title: `Creative Log — ${date}`,
        energy: 3,
        flow: 'building',
        tags: [],
        focus: '',
        shipped: [],
      };
      return {
        date,
        frontmatter,
        body,
        raw: serializeMarkdownDocument(frontmatter, body),
        stats: computeEntryStats(body),
        exists: false,
      };
    }
  }

  async saveEntry(
    date: string,
    payload: { frontmatter?: Partial<JournalFrontmatter>; body: string },
  ): Promise<JournalEntry> {
    await this.ensureInitialized();
    const existing = await this.getEntry(date);
    const mergedFm: Partial<JournalFrontmatter> = {
      ...existing.frontmatter,
      ...payload.frontmatter,
      date,
      updatedAt: new Date().toISOString(),
    };
    return this.writeEntryFile(date, mergedFm, payload.body);
  }

  async deleteEntry(date: string): Promise<boolean> {
    await this.ensureInitialized();
    const filePath = this.getEntryPath(date);
    try {
      await fs.unlink(filePath);
      return true;
    } catch {
      return false;
    }
  }

  private async writeNoteFile(
    slug: string,
    title: string,
    tags: string[],
    body: string,
  ): Promise<EvergreenNote> {
    const safeSlug = sanitizeSlug(slug);
    const filePath = this.getNotePath(safeSlug);
    const nowIso = new Date().toISOString();
    const inlineTags = extractInlineTags(body);
    const mergedTags = Array.from(
      new Set([...tags.map(normalizeTag).filter(Boolean), ...inlineTags]),
    );

    const fm: JournalFrontmatter = {
      date: nowIso.slice(0, 10),
      title: title.trim() || safeSlug,
      energy: 3,
      flow: 'brainstorming',
      tags: mergedTags,
      updatedAt: nowIso,
    };

    const raw = serializeMarkdownDocument(fm, body);
    await fs.writeFile(filePath, raw, 'utf8');
    return {
      slug: safeSlug,
      title: fm.title,
      tags: mergedTags,
      body,
      raw,
      wikiLinks: extractWikiLinks(body),
      updatedAt: nowIso,
    };
  }

  async listNotes(): Promise<EvergreenNote[]> {
    await this.ensureInitialized();
    const files = await this.findAllNoteFiles();
    const notes: EvergreenNote[] = [];

    for (const { slug, filePath } of files) {
      const raw = await fs.readFile(filePath, 'utf8');
      const { frontmatter, body } = parseMarkdownDocument(raw, slug);
      notes.push({
        slug,
        title: frontmatter.title || slug,
        tags: Array.from(new Set([...frontmatter.tags, ...extractInlineTags(body)])),
        body,
        raw,
        wikiLinks: extractWikiLinks(body),
        updatedAt: frontmatter.updatedAt ?? new Date().toISOString(),
      });
    }

    return notes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getNote(slug: string): Promise<EvergreenNote | null> {
    await this.ensureInitialized();
    const safe = sanitizeSlug(slug);
    const filePath = this.getNotePath(safe);
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const { frontmatter, body } = parseMarkdownDocument(raw, safe);
      return {
        slug: safe,
        title: frontmatter.title || safe,
        tags: Array.from(new Set([...frontmatter.tags, ...extractInlineTags(body)])),
        body,
        raw,
        wikiLinks: extractWikiLinks(body),
        updatedAt: frontmatter.updatedAt ?? new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  async saveNote(
    slug: string,
    payload: { title?: string; tags?: string[]; body: string },
  ): Promise<EvergreenNote> {
    await this.ensureInitialized();
    const safe = sanitizeSlug(slug);
    const existing = await this.getNote(safe);
    return this.writeNoteFile(
      safe,
      payload.title ?? existing?.title ?? safe.replace(/-/g, ' '),
      payload.tags ?? existing?.tags ?? [],
      payload.body,
    );
  }

  async deleteNote(slug: string): Promise<boolean> {
    await this.ensureInitialized();
    const filePath = this.getNotePath(slug);
    try {
      await fs.unlink(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async getBacklinks(targetId: string): Promise<BacklinkRef[]> {
    await this.ensureInitialized();
    const normalizedTarget = targetId.trim().toLowerCase();
    const refs: BacklinkRef[] = [];

    const entries = await this.findAllEntryFiles();
    for (const { date, filePath } of entries) {
      if (date.toLowerCase() === normalizedTarget) continue;
      const entry = await this.readEntryFromFile(date, filePath);
      const matchLine = findWikiLinkContext(entry.body, normalizedTarget);
      if (matchLine !== null) {
        refs.push({
          sourceType: 'entry',
          sourceId: date,
          sourceTitle: entry.frontmatter.title,
          context: matchLine,
        });
      }
    }

    const notes = await this.listNotes();
    for (const note of notes) {
      if (note.slug.toLowerCase() === normalizedTarget) continue;
      const matchLine = findWikiLinkContext(note.body, normalizedTarget);
      if (matchLine !== null) {
        refs.push({
          sourceType: 'note',
          sourceId: note.slug,
          sourceTitle: note.title,
          context: matchLine,
        });
      }
    }

    return refs;
  }

  async search(query: string, tag?: string): Promise<SearchResult[]> {
    await this.ensureInitialized();
    const q = query.trim().toLowerCase();
    const tagFilter = tag ? normalizeTag(tag) : '';
    const results: SearchResult[] = [];

    const entryFiles = await this.findAllEntryFiles();
    for (const { date, filePath } of entryFiles) {
      const entry = await this.readEntryFromFile(date, filePath);
      if (tagFilter && !entry.frontmatter.tags.includes(tagFilter)) continue;

      const haystack = `${entry.frontmatter.title}\n${entry.frontmatter.focus ?? ''}\n${entry.body}\n${entry.frontmatter.tags.join(' ')}`.toLowerCase();
      if (q && !haystack.includes(q)) continue;

      let score = 1;
      if (q) {
        if (entry.frontmatter.title.toLowerCase().includes(q)) score += 5;
        if (entry.frontmatter.focus?.toLowerCase().includes(q)) score += 3;
        if (date.includes(q)) score += 4;
      }

      results.push({
        type: 'entry',
        id: date,
        date,
        title: entry.frontmatter.title,
        tags: entry.frontmatter.tags,
        snippet: q ? extractQuerySnippet(entry.body, q) : extractExcerpt(entry.body, 120),
        score,
      });
    }

    const notes = await this.listNotes();
    for (const note of notes) {
      if (tagFilter && !note.tags.includes(tagFilter)) continue;
      const haystack = `${note.slug}\n${note.title}\n${note.body}\n${note.tags.join(' ')}`.toLowerCase();
      if (q && !haystack.includes(q)) continue;

      let score = 1;
      if (q) {
        if (note.title.toLowerCase().includes(q)) score += 5;
        if (note.slug.toLowerCase().includes(q)) score += 4;
      }

      results.push({
        type: 'note',
        id: note.slug,
        title: note.title,
        tags: note.tags,
        snippet: q ? extractQuerySnippet(note.body, q) : extractExcerpt(note.body, 120),
        score,
      });
    }

    return results.sort((a, b) => b.score - a.score || (b.date ?? b.id).localeCompare(a.date ?? a.id));
  }

  async getOverviewStats(referenceToday?: string): Promise<JournalOverviewStats> {
    await this.ensureInitialized();
    const summaries = await this.listEntries();
    const tagCounts = new Map<string, number>();
    let totalWords = 0;
    let totalShipped = 0;

    for (const s of summaries) {
      totalWords += s.wordCount;
      totalShipped += s.shippedCount;
      for (const tag of s.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }

    const notes = await this.listNotes();
    for (const n of notes) {
      for (const tag of n.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }

    const { currentStreak, longestStreak } = computeStreaks(
      summaries.map((s) => s.date),
      referenceToday,
    );

    const allTags = Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

    const heatmap = summaries
      .map((s) => ({
        date: s.date,
        wordCount: s.wordCount,
        energy: s.energy,
        flow: s.flow,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalEntries: summaries.length,
      totalWords,
      currentStreak,
      longestStreak,
      totalShipped,
      allTags,
      heatmap,
    };
  }

  async listSparks(): Promise<SparkItem[]> {
    await this.ensureInitialized();
    try {
      const raw = await fs.readFile(this.sparksFile, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async addSpark(input: {
    kind: SparkKind;
    content: string;
    language?: string;
    tags?: string[];
  }): Promise<SparkItem> {
    await this.ensureInitialized();
    const sparks = await this.listSparks();
    const item: SparkItem = {
      id: crypto.randomUUID().slice(0, 8),
      kind: input.kind,
      content: input.content.trim(),
      language: input.language?.trim() || undefined,
      tags: Array.from(new Set((input.tags ?? []).map(normalizeTag).filter(Boolean))),
      createdAt: new Date().toISOString(),
    };
    sparks.unshift(item);
    await fs.writeFile(this.sparksFile, JSON.stringify(sparks, null, 2), 'utf8');
    return item;
  }

  async updateSpark(
    id: string,
    patch: Partial<Pick<SparkItem, 'content' | 'kind' | 'language' | 'tags' | 'promotedTo'>>,
  ): Promise<SparkItem | null> {
    await this.ensureInitialized();
    const sparks = await this.listSparks();
    const idx = sparks.findIndex((s) => s.id === id);
    if (idx === -1) return null;

    const current = sparks[idx];
    const updated: SparkItem = {
      ...current,
      ...patch,
      tags: patch.tags
        ? Array.from(new Set(patch.tags.map(normalizeTag).filter(Boolean)))
        : current.tags,
    };
    sparks[idx] = updated;
    await fs.writeFile(this.sparksFile, JSON.stringify(sparks, null, 2), 'utf8');
    return updated;
  }

  async deleteSpark(id: string): Promise<boolean> {
    await this.ensureInitialized();
    const sparks = await this.listSparks();
    const filtered = sparks.filter((s) => s.id !== id);
    if (filtered.length === sparks.length) return false;
    await fs.writeFile(this.sparksFile, JSON.stringify(filtered, null, 2), 'utf8');
    return true;
  }

  async saveSketch(svgContent: string): Promise<{ id: string; url: string }> {
    await this.ensureInitialized();
    const trimmed = svgContent.trim();
    if (!trimmed.startsWith('<svg') || !trimmed.includes('</svg>')) {
      throw new Error('Invalid SVG payload.');
    }
    // Strip any unsafe script tags or inline event handlers.
    const sanitized = trimmed
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    const id = `sketch-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 4)}`;
    await fs.writeFile(path.join(this.sketchesDir, `${id}.svg`), sanitized, 'utf8');
    return { id, url: `/api/sketches/${id}.svg` };
  }

  async getSketch(idWithExt: string): Promise<string | null> {
    await this.ensureInitialized();
    const id = idWithExt.replace(/\.svg$/i, '');
    if (!SKETCH_ID_REGEX.test(id)) return null;
    try {
      return await fs.readFile(path.join(this.sketchesDir, `${id}.svg`), 'utf8');
    } catch {
      return null;
    }
  }
}

function findWikiLinkContext(body: string, normalizedTarget: string): string | null {
  const lines = body.split(/\r?\n/);
  for (const line of lines) {
    const links = extractWikiLinks(line);
    if (links.some((l) => l.toLowerCase() === normalizedTarget)) {
      return line.trim().slice(0, 160);
    }
  }
  return null;
}

function extractQuerySnippet(body: string, queryLower: string): string {
  const lines = body.split(/\r?\n/);
  for (const line of lines) {
    if (line.toLowerCase().includes(queryLower)) {
      return line.trim().slice(0, 140);
    }
  }
  return extractExcerpt(body, 120);
}
