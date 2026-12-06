export type FlowState =
  | 'deep-flow'
  | 'building'
  | 'debugging'
  | 'brainstorming'
  | 'shipping'
  | 'resting';

export type EnergyLevel = 1 | 2 | 3 | 4 | 5;

export interface JournalFrontmatter {
  date: string;
  title: string;
  energy: EnergyLevel;
  flow: FlowState;
  tags: string[];
  focus?: string;
  shipped?: string[];
  mood?: string;
  updatedAt?: string;
}

export interface EntryStats {
  wordCount: number;
  readingMinutes: number;
  codeBlockCount: number;
  taskTotal: number;
  taskDone: number;
  wikiLinks: string[];
  inlineTags: string[];
}

export interface JournalEntry {
  date: string;
  frontmatter: JournalFrontmatter;
  body: string;
  raw: string;
  stats: EntryStats;
  exists: boolean;
}

export interface EntrySummary {
  date: string;
  title: string;
  energy: EnergyLevel;
  flow: FlowState;
  tags: string[];
  focus?: string;
  shippedCount: number;
  wordCount: number;
  codeBlockCount: number;
  taskTotal: number;
  taskDone: number;
  wikiLinks: string[];
  excerpt: string;
  updatedAt?: string;
}

export interface EvergreenNote {
  slug: string;
  title: string;
  tags: string[];
  body: string;
  raw: string;
  wikiLinks: string[];
  updatedAt: string;
}

export type SparkKind = 'idea' | 'snippet' | 'quote' | 'bug' | 'sketch';

export interface SparkItem {
  id: string;
  kind: SparkKind;
  content: string;
  language?: string;
  tags: string[];
  createdAt: string;
  promotedTo?: string;
}

export interface BacklinkRef {
  sourceType: 'entry' | 'note';
  sourceId: string;
  sourceTitle: string;
  context: string;
}

export interface SearchResult {
  type: 'entry' | 'note';
  id: string;
  title: string;
  date?: string;
  tags: string[];
  snippet: string;
  score: number;
}

export interface JournalOverviewStats {
  totalEntries: number;
  totalWords: number;
  currentStreak: number;
  longestStreak: number;
  totalShipped: number;
  allTags: Array<{ tag: string; count: number }>;
  heatmap: Array<{
    date: string;
    wordCount: number;
    energy: EnergyLevel;
    flow: FlowState;
  }>;
}

export const FLOW_STATE_META: Record<
  FlowState,
  { label: string; emoji: string; description: string }
> = {
  'deep-flow': {
    label: 'Deep Flow',
    emoji: '⚡',
    description: 'High-focus creative immersion',
  },
  building: {
    label: 'Building',
    emoji: '🛠️',
    description: 'Steady architecture & making',
  },
  debugging: {
    label: 'Debugging',
    emoji: '🪲',
    description: 'Untangling systems & edge cases',
  },
  brainstorming: {
    label: 'Brainstorming',
    emoji: '✨',
    description: 'Divergent exploration & sketching',
  },
  shipping: {
    label: 'Shipping',
    emoji: '🚀',
    description: 'Polishing, releasing, sharing',
  },
  resting: {
    label: 'Resting',
    emoji: '🌙',
    description: 'Recharging & quiet reflection',
  },
};
