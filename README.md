# journal.md — Creative Developer Daily Studio

A local-first, plaintext Markdown daily journal studio built specifically for creative developers, engineers, and makers.

## Why TypeScript?
Built end-to-end in **TypeScript** (`React 19 + Vite + Tailwind CSS v4 + Express 5 + Node 24`) for strict shared types across YAML frontmatter schemas, Markdown AST indexing, keyboard-first studio interactions, and plaintext file persistence.

## Key Features
- **Plaintext `.md` Vault (`data/`)**: Every daily log is saved directly to `data/entries/YYYY/YYYY-MM-DD.md` with clean YAML frontmatter (`title`, `energy`, `flow`, `focus`, `tags`, `shipped`)—100% Git-friendly, zero lock-in.
- **Dev & Creator Rituals**: Energy meter (`1–5`), Flow State tracker (`Deep Flow`, `Building`, `Debugging`, `Brainstorming`, `Shipping`, `Resting`), North Star Focus bar, and **Shipped Today** win pills.
- **Keyboard-First Markdown Studio**:
  - Split / Write / Read modes (`Cmd/Ctrl+E`), Zen Focus Mode (`Cmd/Ctrl+\`), and Universal Command Palette (`Cmd/Ctrl+K`).
  - **Slash Commands (`/`)** to insert fenced code blocks, ADRs, bug postmortems, ship logs, callouts, checklists, or launch the Sketchpad.
  - **`[[WikiLinks]]` & Bidirectional Backlinks** connecting daily logs and Evergreen Notes (`data/notes/*.md`), with autocomplete on `[[`.
  - **Interactive Preview**: Syntax-highlighted code blocks with copy buttons, Obsidian-style `[!IDEA]` callouts, and clickable task checkboxes that toggle `- [ ]` ↔ `- [x]` directly in Markdown.
- **Built-in Vector SVG Sketchpad**: Draw architecture diagrams or UI wireframes and embed them directly into entries as sanitized `.svg` files (`data/sketches/`).
- **Sparks Inbox & Creative Prompts**: Capture stray ideas, code snippets, and quotes anytime (`data/sparks.json`) and promote them into any journal entry in one click, paired with shuffled Oblique-style Creative Engineering Prompts.
- **98-Day Rhythm Heatmap & Flow Timer**: Streak tracking, activity heatmap, and an integrated `25m / 50m / 10m` Pomodoro timer with gentle Web Audio chime.

## Running Locally

```bash
npm install
npm run dev
```

- Frontend Studio: `http://localhost:5173`
- API Server: `http://localhost:3456`

### Production Build & Start

```bash
npm run build
npm start
```

### Tests & Typecheck

```bash
npm run typecheck
npm test
```
