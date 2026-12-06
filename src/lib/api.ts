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
} from '@shared/types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStats(today: string): Promise<JournalOverviewStats> {
    return request(`/api/stats?today=${encodeURIComponent(today)}`);
  },

  listEntries(): Promise<{ entries: EntrySummary[] }> {
    return request('/api/entries');
  },

  getEntry(date: string): Promise<JournalEntry> {
    return request(`/api/entries/${encodeURIComponent(date)}`);
  },

  saveEntry(
    date: string,
    payload: { frontmatter: Partial<JournalFrontmatter>; body: string },
  ): Promise<JournalEntry> {
    return request(`/api/entries/${encodeURIComponent(date)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteEntry(date: string): Promise<{ deleted: boolean }> {
    return request(`/api/entries/${encodeURIComponent(date)}`, {
      method: 'DELETE',
    });
  },

  listNotes(): Promise<{ notes: EvergreenNote[] }> {
    return request('/api/notes');
  },

  getNote(slug: string): Promise<EvergreenNote> {
    return request(`/api/notes/${encodeURIComponent(slug)}`);
  },

  saveNote(
    slug: string,
    payload: { title: string; tags: string[]; body: string },
  ): Promise<EvergreenNote> {
    return request(`/api/notes/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteNote(slug: string): Promise<{ deleted: boolean }> {
    return request(`/api/notes/${encodeURIComponent(slug)}`, {
      method: 'DELETE',
    });
  },

  getBacklinks(id: string): Promise<{ backlinks: BacklinkRef[] }> {
    return request(`/api/backlinks/${encodeURIComponent(id)}`);
  },

  search(query: string, tag?: string): Promise<{ results: SearchResult[] }> {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (tag) params.set('tag', tag);
    return request(`/api/search?${params.toString()}`);
  },

  listSparks(): Promise<{ sparks: SparkItem[] }> {
    return request('/api/sparks');
  },

  addSpark(payload: {
    kind: SparkKind;
    content: string;
    language?: string;
    tags?: string[];
  }): Promise<SparkItem> {
    return request('/api/sparks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateSpark(
    id: string,
    patch: Partial<Pick<SparkItem, 'content' | 'promotedTo' | 'tags'>>,
  ): Promise<SparkItem> {
    return request(`/api/sparks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteSpark(id: string): Promise<{ deleted: boolean }> {
    return request(`/api/sparks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  saveSketch(svg: string): Promise<{ id: string; url: string }> {
    return request('/api/sketches', {
      method: 'POST',
      body: JSON.stringify({ svg }),
    });
  },
};
