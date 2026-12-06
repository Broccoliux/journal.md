import path from 'node:path';
import { createApp } from './app.js';
import { JournalStore } from './storage.js';

const PORT = Number(process.env.PORT ?? 3456);
const DATA_DIR = process.env.JOURNAL_DATA_DIR
  ? path.resolve(process.env.JOURNAL_DATA_DIR)
  : path.resolve(process.cwd(), 'data');

const store = new JournalStore({ dataDir: DATA_DIR, seedOnEmpty: true });
await store.ensureInitialized();

const app = createApp(store);
app.listen(PORT, () => {
  console.log(`journal.md API server listening on http://localhost:${PORT}`);
  console.log(`Markdown vault directory: ${store.dataDir}`);
});
