import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { SparkKind } from '../shared/types.js';
import { isValidDateKey, JournalStore } from './storage.js';

function paramStr(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export function createApp(store: JournalStore) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, dataDir: store.dataDir });
  });

  app.get('/api/stats', async (req, res) => {
    const today = typeof req.query.today === 'string' ? req.query.today : undefined;
    const stats = await store.getOverviewStats(today);
    res.json(stats);
  });

  app.get('/api/entries', async (_req, res) => {
    const entries = await store.listEntries();
    res.json({ entries });
  });

  app.get('/api/entries/:date', async (req, res) => {
    const date = paramStr(req.params.date);
    if (!isValidDateKey(date)) {
      res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
      return;
    }
    const entry = await store.getEntry(date);
    res.json(entry);
  });

  app.put('/api/entries/:date', async (req, res) => {
    const date = paramStr(req.params.date);
    if (!isValidDateKey(date)) {
      res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
      return;
    }
    const body = typeof req.body?.body === 'string' ? req.body.body : '';
    const frontmatter =
      req.body?.frontmatter && typeof req.body.frontmatter === 'object'
        ? req.body.frontmatter
        : {};
    const saved = await store.saveEntry(date, { frontmatter, body });
    res.json(saved);
  });

  app.delete('/api/entries/:date', async (req, res) => {
    const date = paramStr(req.params.date);
    if (!isValidDateKey(date)) {
      res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
      return;
    }
    const deleted = await store.deleteEntry(date);
    res.json({ deleted });
  });

  app.get('/api/export/:date', async (req, res) => {
    const date = paramStr(req.params.date);
    if (!isValidDateKey(date)) {
      res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
      return;
    }
    const entry = await store.getEntry(date);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${date}.md"`);
    res.send(entry.raw);
  });

  app.get('/api/notes', async (_req, res) => {
    const notes = await store.listNotes();
    res.json({ notes });
  });

  app.get('/api/notes/:slug', async (req, res) => {
    const slug = paramStr(req.params.slug);
    const note = await store.getNote(slug);
    if (!note) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }
    res.json(note);
  });

  app.put('/api/notes/:slug', async (req, res) => {
    const slug = paramStr(req.params.slug);
    const body = typeof req.body?.body === 'string' ? req.body.body : '';
    const title = typeof req.body?.title === 'string' ? req.body.title : undefined;
    const tags = Array.isArray(req.body?.tags) ? req.body.tags.map(String) : undefined;
    const saved = await store.saveNote(slug, { title, tags, body });
    res.json(saved);
  });

  app.delete('/api/notes/:slug', async (req, res) => {
    const slug = paramStr(req.params.slug);
    const deleted = await store.deleteNote(slug);
    res.json({ deleted });
  });

  app.get('/api/backlinks/:id', async (req, res) => {
    const id = paramStr(req.params.id);
    const backlinks = await store.getBacklinks(id);
    res.json({ backlinks });
  });

  app.get('/api/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const tag = typeof req.query.tag === 'string' ? req.query.tag : undefined;
    const results = await store.search(q, tag);
    res.json({ results });
  });

  app.get('/api/sparks', async (_req, res) => {
    const sparks = await store.listSparks();
    res.json({ sparks });
  });

  app.post('/api/sparks', async (req, res) => {
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!content) {
      res.status(400).json({ error: 'Spark content is required.' });
      return;
    }
    const validKinds: SparkKind[] = ['idea', 'snippet', 'quote', 'bug', 'sketch'];
    const kind: SparkKind = validKinds.includes(req.body?.kind) ? req.body.kind : 'idea';
    const language =
      typeof req.body?.language === 'string' ? req.body.language : undefined;
    const tags = Array.isArray(req.body?.tags) ? req.body.tags.map(String) : [];

    const created = await store.addSpark({ kind, content, language, tags });
    res.status(201).json(created);
  });

  app.patch('/api/sparks/:id', async (req, res) => {
    const id = paramStr(req.params.id);
    const updated = await store.updateSpark(id, {
      content: typeof req.body?.content === 'string' ? req.body.content : undefined,
      promotedTo:
        typeof req.body?.promotedTo === 'string' ? req.body.promotedTo : undefined,
      tags: Array.isArray(req.body?.tags) ? req.body.tags.map(String) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Spark not found' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/sparks/:id', async (req, res) => {
    const id = paramStr(req.params.id);
    const deleted = await store.deleteSpark(id);
    res.json({ deleted });
  });

  app.post('/api/sketches', async (req, res) => {
    const svg = typeof req.body?.svg === 'string' ? req.body.svg : '';
    if (!svg.trim()) {
      res.status(400).json({ error: 'SVG payload is required.' });
      return;
    }
    const saved = await store.saveSketch(svg);
    res.status(201).json(saved);
  });

  app.get('/api/sketches/:id', async (req, res) => {
    const id = paramStr(req.params.id);
    const svg = await store.getSketch(id);
    if (!svg) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.send(svg);
  });

  if (process.env.NODE_ENV === 'production') {
    const clientDist = path.resolve(process.cwd(), 'dist/client');
    app.use(express.static(clientDist));
    app.get('/{*splat}', async (_req, res, next) => {
      try {
        const html = await fs.readFile(path.join(clientDist, 'index.html'), 'utf8');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
      } catch {
        next();
      }
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(400).json({ error: message });
  });

  return app;
}
