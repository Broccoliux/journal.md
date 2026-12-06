import type { JournalFrontmatter, SparkItem } from '../shared/types.js';

function offsetDate(baseDate: string, deltaDays: number): string {
  const [y, m, d] = baseDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function buildSeedData(today: string): {
  entries: Array<{ date: string; frontmatter: JournalFrontmatter; body: string }>;
  notes: Array<{ slug: string; title: string; tags: string[]; body: string }>;
  sparks: SparkItem[];
} {
  const d0 = today;
  const d1 = offsetDate(today, -1);
  const d2 = offsetDate(today, -2);
  const d4 = offsetDate(today, -4);
  const d6 = offsetDate(today, -6);

  return {
    entries: [
      {
        date: d0,
        frontmatter: {
          date: d0,
          title: 'Designing the Local-First Creative Engine',
          energy: 4,
          flow: 'deep-flow',
          focus: 'Ship a distraction-free Markdown studio with instant wikilinks',
          mood: 'electric',
          tags: ['architecture', 'creative-coding', 'typescript'],
          shipped: [
            'Plaintext YAML + Markdown storage engine',
            'Slash-command block palette & live SVG sketchpad',
          ],
        },
        body: `## Morning Intention
Today is about honoring **craft over clutter**. Every developer journal should feel like a calm, high-precision instrument—fast under the fingers, zero lock-in, and genuinely inspiring to open each morning.

- [x] Finalize \`YYYY-MM-DD.md\` frontmatter schema
- [x] Wire \`[[wikilinks]]\` and bidirectional backlinks
- [ ] Sketch shader ideas for [[creative-principles]]

## Architecture Notes
Keeping entries as real Markdown files on disk means \`git diff\` works out of the box and nothing is trapped in an opaque database.

\`\`\`ts
// Zero-lock-in creative persistence
export interface DailyArtifact {
  date: string;
  energy: 1 | 2 | 3 | 4 | 5;
  flow: 'deep-flow' | 'building' | 'shipping';
  wikiLinks: string[];
}
\`\`\`

> "Simplicity is about subtracting the obvious and adding the meaningful." — John Maeda

## Evening Reflection
Linked today's layout decisions back to [[architecture-patterns]]. Feeling energized for tomorrow's experiment.`,
      },
      {
        date: d1,
        frontmatter: {
          date: d1,
          title: 'Shader Palette & Micro-Interactions',
          energy: 5,
          flow: 'shipping',
          focus: 'Polish keyboard navigation and command palette ergonomics',
          mood: 'focused',
          tags: ['ui-craft', 'shaders', 'dx'],
          shipped: [
            'Cmd+K universal command palette',
            'Pomodoro deep-work flow timer in top bar',
          ],
        },
        body: `## Creative Log
Spent the afternoon tuning contrast ratios between obsidian slate and warm amber ink. Good tools disappear when you enter flow.

- [x] Add keyboard shortcuts for view modes
- [x] Build interactive checklist toggling directly in preview

\`\`\`glsl
// Warm amber glow falloff for focus vignette
float vignette(vec2 uv) {
  float d = length(uv - 0.5);
  return smoothstep(0.85, 0.25, d);
}
\`\`\`

Revisited [[creative-principles]] to keep the interface restrained and tactile.`,
      },
      {
        date: d2,
        frontmatter: {
          date: d2,
          title: 'Untangling State Sync Edge Cases',
          energy: 3,
          flow: 'debugging',
          focus: 'Eliminate race conditions on rapid autosave',
          mood: 'methodical',
          tags: ['debugging', 'systems', 'typescript'],
          shipped: ['Debounced save queue with dirty-state guard'],
        },
        body: `## Root Cause Investigation
Noticed a subtle flicker when switching dates faster than the debounce timer flushed. Solved it by tracking the active \`entryDate\` token on save callbacks and flushing before navigation.

- [x] Reproduce rapid date-switch race
- [x] Add deterministic save test suite

See [[architecture-patterns]] for the state-machine diagram notes.`,
      },
      {
        date: d4,
        frontmatter: {
          date: d4,
          title: 'Generative Soundscapes for Coding Sessions',
          energy: 4,
          flow: 'brainstorming',
          focus: 'Explore Web Audio ambient drones for deep focus',
          mood: 'curious',
          tags: ['audio', 'creative-coding', 'experiments'],
          shipped: ['Prototype pentatonic tape-loop synth idea'],
        },
        body: `## Idea Stream
What if a journal could pair with a minimal generative tape loop? Soft filtered noise + slow fifth intervals when the Pomodoro timer starts.

\`\`\`ts
const scaleHz = [220, 261.63, 293.66, 329.63, 392.0];
const pickNote = (step: number) => scaleHz[step % scaleHz.length];
\`\`\`

Captures like this belong in the **Idea Sparks** drawer before graduating into full notes like [[creative-principles]].`,
      },
      {
        date: d6,
        frontmatter: {
          date: d6,
          title: 'Quiet Sunday System Reset',
          energy: 2,
          flow: 'resting',
          focus: 'Clear backlog and pick three creative bets for the week',
          mood: 'calm',
          tags: ['reflection', 'weekly-reset'],
          shipped: ['Archived 14 stale tasks and simplified roadmap'],
        },
        body: `## Weekly Review
Stepping away from the screen for a walk unlocked the simplest design for the sidebar: **Calendar Heatmap + Sparks + Evergreen Notes**. Nothing else needed.

- [x] Weekly review walk
- [x] Pick 3 high-leverage bets for next week`,
      },
    ],
    notes: [
      {
        slug: 'creative-principles',
        title: 'Creative Engineering Principles',
        tags: ['philosophy', 'craft', 'creative-coding'],
        body: `# Creative Engineering Principles

A living manifesto for building software that feels tactile, expressive, and enduring.

1. **Speed is a creative feature.** Latency breaks the thread between thought and expression.
2. **Own your medium.** Store thoughts in open, human-readable Markdown files (\`.md\`).
3. **Leave room for happy accidents.** Pair structured logs with an unstructured scratchpad and sketch canvas.
4. **Ship small slices daily.** Momentum compounds faster than perfection.

Connected logs: [[${d0}]], [[${d1}]], [[${d4}]].`,
      },
      {
        slug: 'architecture-patterns',
        title: 'Local-First Architecture Patterns',
        tags: ['architecture', 'systems', 'typescript'],
        body: `# Local-First Architecture Patterns

## Core Principles
- **Source of truth**: Plaintext files on disk (\`entries/YYYY/YYYY-MM-DD.md\`).
- **Derived indexes**: Backlinks, tag counts, and contribution heatmaps are computed deterministically from files—never drifted out of sync.

\`\`\`ts
export type IndexBuilder<T> = (files: string[]) => Promise<T>;
\`\`\`

Referenced in [[${d0}]] and [[${d2}]].`,
      },
    ],
    sparks: [
      {
        id: 'spk-001',
        kind: 'idea',
        content: 'Build an ASCII / SVG state-machine previewer right inside Markdown code fences.',
        tags: ['visualizer', 'devtools'],
        createdAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
      },
      {
        id: 'spk-002',
        kind: 'snippet',
        language: 'ts',
        content: 'const debounce = <T extends unknown[]>(fn: (...a: T) => void, ms = 350) => {\n  let t: ReturnType<typeof setTimeout>;\n  return (...a: T) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };\n};',
        tags: ['typescript', 'utils'],
        createdAt: new Date(Date.now() - 86400_000).toISOString(),
      },
      {
        id: 'spk-003',
        kind: 'quote',
        content: '"Make it work, make it right, make it fast — then make it sing."',
        tags: ['craft'],
        createdAt: new Date().toISOString(),
      },
    ],
  };
}
