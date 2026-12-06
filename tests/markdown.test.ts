import { describe, expect, it } from 'vitest';
import {
  computeEntryStats,
  extractInlineTags,
  extractWikiLinks,
  parseMarkdownDocument,
  serializeMarkdownDocument,
} from '../shared/markdown.js';
import { computeStreaks, isValidDateKey, sanitizeSlug } from '../server/storage.js';

describe('Markdown frontmatter & indexing utilities', () => {
  it('round-trips YAML frontmatter and body cleanly', () => {
    const raw = serializeMarkdownDocument(
      {
        date: '2026-12-06',
        title: 'Creative Engine Day 1',
        energy: 5,
        flow: 'deep-flow',
        tags: ['TypeScript', 'Creative Coding'],
        focus: 'Ship MVP',
        shipped: ['Built parser', 'Added sketchpad'],
      },
      '## Notes\nWorking on [[architecture-patterns]] with #craft.',
    );

    const parsed = parseMarkdownDocument(raw, '2026-12-06');
    expect(parsed.frontmatter.title).toBe('Creative Engine Day 1');
    expect(parsed.frontmatter.energy).toBe(5);
    expect(parsed.frontmatter.flow).toBe('deep-flow');
    expect(parsed.frontmatter.tags).toEqual(['typescript', 'creative-coding']);
    expect(parsed.frontmatter.shipped).toEqual(['Built parser', 'Added sketchpad']);
    expect(parsed.body).toContain('[[architecture-patterns]]');
  });

  it('ignores wikilinks and #tags inside fenced or inline code blocks', () => {
    const body = `
Real link [[creative-principles]] and real #shaders tag.

\`\`\`ts
// Should be ignored: [[fake-link]] #not-a-tag
const x = "#ignored";
\`\`\`

Inline \`[[also-ignored]] #nope\` should not count.
`;
    expect(extractWikiLinks(body)).toEqual(['creative-principles']);
    expect(extractInlineTags(body)).toEqual(['shaders']);

    const stats = computeEntryStats(body);
    expect(stats.codeBlockCount).toBe(1);
    expect(stats.wikiLinks).toEqual(['creative-principles']);
    expect(stats.inlineTags).toEqual(['shaders']);
    expect(stats.wordCount).toBeGreaterThan(5);
  });

  it('counts completed and pending tasks accurately', () => {
    const body = `- [x] Ship parser\n- [ ] Write tests\n* [X] Verify build\n`;
    const stats = computeEntryStats(body);
    expect(stats.taskTotal).toBe(3);
    expect(stats.taskDone).toBe(2);
  });

  it('computes current and longest streaks accurately', () => {
    const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06'];
    const streaks = computeStreaks(dates, '2026-12-06');
    expect(streaks.longestStreak).toBe(3);
    expect(streaks.currentStreak).toBe(2);
  });

  it('validates dates and sanitizes slugs safely against traversal', () => {
    expect(isValidDateKey('2026-12-06')).toBe(true);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('../etc/passwd')).toBe(false);
    expect(sanitizeSlug('My Creative Idea!')).toBe('my-creative-idea');
    expect(() => sanitizeSlug('...')).toThrow();
  });
});
