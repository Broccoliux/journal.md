import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.js';
import { JournalStore } from '../server/storage.js';

describe('journal.md API integration', () => {
  let tmpDir: string;
  let store: JournalStore;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'journal-md-test-'));
    store = new JournalStore({ dataDir: tmpDir, seedOnEmpty: false });
    await store.ensureInitialized();
    app = createApp(store);
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('creates, reads, searches, and exports a daily markdown entry', async () => {
    const putRes = await request(app)
      .put('/api/entries/2026-12-06')
      .send({
        frontmatter: {
          title: 'WebGL Fluid Experiment',
          energy: 4,
          flow: 'deep-flow',
          tags: ['webgl', 'creative-coding'],
          shipped: ['Curl noise particle pass'],
        },
        body: 'Explored advection shaders and linked [[shader-cookbook]].\n\n- [x] Particle pass',
      });

    expect(putRes.status).toBe(200);
    expect(putRes.body.exists).toBe(true);
    expect(putRes.body.frontmatter.title).toBe('WebGL Fluid Experiment');

    // Verify real .md file exists on disk
    const mdPath = path.join(tmpDir, 'entries', '2026', '2026-12-06.md');
    const diskContent = await fs.readFile(mdPath, 'utf8');
    expect(diskContent).toContain('WebGL Fluid Experiment');
    expect(diskContent).toContain('[[shader-cookbook]]');

    // Verify backlink resolution for shader-cookbook
    const blRes = await request(app).get('/api/backlinks/shader-cookbook');
    expect(blRes.status).toBe(200);
    expect(blRes.body.backlinks).toHaveLength(1);
    expect(blRes.body.backlinks[0].sourceId).toBe('2026-12-06');

    // Verify search
    const searchRes = await request(app).get('/api/search?q=advection');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.results).toHaveLength(1);
    expect(searchRes.body.results[0].id).toBe('2026-12-06');

    // Verify raw export
    const exportRes = await request(app).get('/api/export/2026-12-06');
    expect(exportRes.status).toBe(200);
    expect(exportRes.text).toContain('Curl noise particle pass');
  });

  it('rejects invalid date keys cleanly', async () => {
    const res = await request(app).get('/api/entries/not-a-date');
    expect(res.status).toBe(400);
  });

  it('manages sparks inbox and SVG sketches safely', async () => {
    const sparkRes = await request(app)
      .post('/api/sparks')
      .send({
        kind: 'snippet',
        language: 'ts',
        content: 'const lerp = (a: number, b: number, t: number) => a + (b - a) * t;',
        tags: ['math'],
      });
    expect(sparkRes.status).toBe(201);
    expect(sparkRes.body.id).toBeTruthy();

    const listSparks = await request(app).get('/api/sparks');
    expect(listSparks.body.sparks).toHaveLength(1);

    const sketchRes = await request(app)
      .post('/api/sketches')
      .send({
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><script>alert(1)</script><circle cx="50" cy="50" r="20" onclick="evil()"/></svg>',
      });
    expect(sketchRes.status).toBe(201);
    expect(sketchRes.body.url).toMatch(/^\/api\/sketches\/sketch-.*\.svg$/);

    const fetchSvg = await request(app).get(sketchRes.body.url);
    expect(fetchSvg.status).toBe(200);
    const svgText =
      typeof fetchSvg.text === 'string'
        ? fetchSvg.text
        : Buffer.isBuffer(fetchSvg.body)
          ? fetchSvg.body.toString('utf8')
          : String(fetchSvg.body);
    expect(svgText).not.toContain('<script>');
    expect(svgText).not.toContain('onclick');
    expect(svgText).toContain('<circle');
  });
});
