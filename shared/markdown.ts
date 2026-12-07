import yaml from 'js-yaml';
import type {
  EnergyLevel,
  EntryStats,
  FlowState,
  JournalFrontmatter,
} from './types.js';

const VALID_FLOWS: FlowState[] = [
  'deep-flow',
  'building',
  'debugging',
  'brainstorming',
  'shipping',
  'resting',
];

/**
 * Normalizes a tag string by stripping leading '#' and lowercasing.
 */
export function normalizeTag(tag: string): string {
  return tag.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '-');
}

/**
 * Extracts [[wikilink]] targets from markdown body, ignoring fenced code blocks.
 */
export function extractWikiLinks(markdown: string): string[] {
  const withoutCode = stripCodeBlocks(markdown);
  const matches = withoutCode.matchAll(/\[\[([^\]|#\n]+)(?:#[^\]|\n]+)?(?:\|[^\]]+)?\]\]/g);
  const links = new Set<string>();
  for (const match of matches) {
    const slug = match[1].trim();
    if (slug) links.add(slug);
  }
  return Array.from(links);
}

/**
 * Extracts inline #tags from markdown body, ignoring headings and fenced code blocks.
 */
export function extractInlineTags(markdown: string): string[] {
  const withoutCode = stripCodeBlocks(markdown);
  const matches = withoutCode.matchAll(/(?:^|[\s(])#([a-zA-Z][a-zA-Z0-9_-]{1,39})\b/g);
  const tags = new Set<string>();
  for (const match of matches) {
    tags.add(normalizeTag(match[1]));
  }
  return Array.from(tags);
}

/**
 * Removes fenced and inline code blocks for accurate prose analysis.
 */
export function stripCodeBlocks(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]+`/g, ' ');
}

/**
 * Computes statistics from markdown body content.
 */
export function computeEntryStats(body: string): EntryStats {
  const codeBlockMatches = body.match(/```[\s\S]*?```/g);
  const codeBlockCount = codeBlockMatches ? codeBlockMatches.length : 0;

  const taskMatches = Array.from(body.matchAll(/^\s*[-*]\s+\[([ xX])\]/gm));
  const taskTotal = taskMatches.length;
  const taskDone = taskMatches.filter((m) => m[1].toLowerCase() === 'x').length;

  const plain = stripCodeBlocks(body)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~`[\]]/g, ' ')
    .trim();

  const wordCount = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = wordCount === 0 ? 0 : Math.max(1, Math.ceil(wordCount / 220));

  return {
    wordCount,
    readingMinutes,
    codeBlockCount,
    taskTotal,
    taskDone,
    wikiLinks: extractWikiLinks(body),
    inlineTags: extractInlineTags(body),
  };
}

/**
 * Parses YAML frontmatter + Markdown body from a raw .md file.
 */
export function parseMarkdownDocument(
  raw: string,
  fallbackDate: string,
): { frontmatter: JournalFrontmatter; body: string } {
  const fmRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n*([\s\S]*)$/;
  const match = raw.match(fmRegex);

  let parsedFm: Record<string, unknown> = {};
  let body = raw;

  if (match) {
    try {
      const loaded = yaml.load(match[1]);
      if (loaded && typeof loaded === 'object' && !Array.isArray(loaded)) {
        parsedFm = loaded as Record<string, unknown>;
      }
    } catch {
      parsedFm = {};
    }
    body = match[2] ?? '';
  }

  const rawEnergy = Number(parsedFm.energy);
  const energy: EnergyLevel =
    rawEnergy >= 1 && rawEnergy <= 5 ? (Math.round(rawEnergy) as EnergyLevel) : 3;

  const rawFlow = String(parsedFm.flow ?? 'building') as FlowState;
  const flow: FlowState = VALID_FLOWS.includes(rawFlow) ? rawFlow : 'building';

  const fmTags = Array.isArray(parsedFm.tags)
    ? parsedFm.tags.map((t) => normalizeTag(String(t))).filter(Boolean)
    : [];

  const shipped = Array.isArray(parsedFm.shipped)
    ? parsedFm.shipped.map((s) => String(s).trim()).filter(Boolean)
    : [];

  const frontmatter: JournalFrontmatter = {
    date: typeof parsedFm.date === 'string' && parsedFm.date ? parsedFm.date : fallbackDate,
    title:
      typeof parsedFm.title === 'string' && parsedFm.title.trim()
        ? parsedFm.title.trim()
        : `Log ${fallbackDate}`,
    energy,
    flow,
    tags: Array.from(new Set(fmTags)),
    focus: typeof parsedFm.focus === 'string' ? parsedFm.focus.trim() : undefined,
    shipped,
    mood: typeof parsedFm.mood === 'string' ? parsedFm.mood.trim() : undefined,
    updatedAt:
      typeof parsedFm.updatedAt === 'string' ? parsedFm.updatedAt : undefined,
  };

  return { frontmatter, body };
}

/**
 * Serializes frontmatter and body into a clean Git-friendly Markdown file.
 */
export function serializeMarkdownDocument(
  frontmatter: JournalFrontmatter,
  body: string,
): string {
  const cleanFm: Record<string, unknown> = {
    date: frontmatter.date,
    title: frontmatter.title || `Log ${frontmatter.date}`,
    energy: frontmatter.energy ?? 3,
    flow: frontmatter.flow ?? 'building',
    tags: Array.from(new Set((frontmatter.tags ?? []).map(normalizeTag).filter(Boolean))),
  };

  if (frontmatter.focus?.trim()) {
    cleanFm.focus = frontmatter.focus.trim();
  }
  if (frontmatter.mood?.trim()) {
    cleanFm.mood = frontmatter.mood.trim();
  }
  if (frontmatter.shipped && frontmatter.shipped.length > 0) {
    cleanFm.shipped = frontmatter.shipped.map((s) => s.trim()).filter(Boolean);
  }
  if (frontmatter.updatedAt) {
    cleanFm.updatedAt = frontmatter.updatedAt;
  }

  const yamlStr = yaml.dump(cleanFm, {
    lineWidth: 100,
    noRefs: true,
    quotingType: '"',
  });

  const normalizedBody = body.replace(/^\n+/, '');
  return `---\n${yamlStr}---\n\n${normalizedBody}`;
}

/**
 * Builds a clean default daily entry scaffold for a given date.
 */
export function buildDefaultEntryBody(date: string): string {
  return `## Morning Intention
What am I building, exploring, or unblocking today?

- [ ] Define the smallest shippable slice
- [ ] Protect 90 minutes of uninterrupted deep work

## Creative Log & Scratchpad
Capture architectural thoughts, experiments, or creative sparks here. Link notes with [[creative-principles]].

\`\`\`ts
// Quick thought or snippet
export const today = "${date}";
\`\`\`

## Evening Ship Log
- What moved forward today?
- What surprised me or sparked curiosity?
`;
}

/**
 * Extracts a short readable excerpt from markdown body.
 */
export function extractExcerpt(body: string, maxLength = 140): string {
  const plain = stripCodeBlocks(body)
    .replace(/^#+\s+/gm, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target, alias) => alias || target)
    .replace(/[*_~`>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`;
}
