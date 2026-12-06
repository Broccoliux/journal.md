export interface CreativePrompt {
  category: 'Architecture' | 'Creative Flow' | 'Debugging' | 'Craft';
  prompt: string;
}

export const CREATIVE_PROMPTS: CreativePrompt[] = [
  {
    category: 'Creative Flow',
    prompt: 'What is the smallest, weirdest prototype you could ship in 45 minutes today?',
  },
  {
    category: 'Architecture',
    prompt: 'If you deleted half the abstractions in your current project, what would remain?',
  },
  {
    category: 'Craft',
    prompt: 'Which edge case or empty state could be turned into a moment of delight?',
  },
  {
    category: 'Debugging',
    prompt: 'Describe the bug out loud as if it were a feature trying to tell you something.',
  },
  {
    category: 'Creative Flow',
    prompt: 'Borrow a metaphor from music, cinema, or printmaking for the system you are building.',
  },
  {
    category: 'Architecture',
    prompt: 'Where is state duplicated instead of derived? Can one source of truth replace both?',
  },
  {
    category: 'Craft',
    prompt: 'What would feel effortless if you removed two clicks or one modal from this workflow?',
  },
  {
    category: 'Debugging',
    prompt: 'Write down the exact invariant you assumed was true—then prove where it broke.',
  },
  {
    category: 'Creative Flow',
    prompt: 'Invert the constraint: what happens if the user only uses the keyboard?',
  },
  {
    category: 'Craft',
    prompt: 'Name one decision you made today that Future You will thank you for in 6 months.',
  },
];

export interface SlashBlock {
  id: string;
  label: string;
  description: string;
  shortcut?: string;
  kind: 'insert' | 'sketch';
  template?: string;
}

export const SLASH_BLOCKS: SlashBlock[] = [
  {
    id: 'code',
    label: 'Code Snippet',
    description: 'Fenced TypeScript code block',
    kind: 'insert',
    template: '```ts\n// snippet\n\n```\n',
  },
  {
    id: 'ship',
    label: 'Ship Log',
    description: 'Record wins, demos, and releases',
    kind: 'insert',
    template: '## Ship Log\n- **Shipped:** \n- **Impact:** \n- **Next slice:** \n',
  },
  {
    id: 'adr',
    label: 'Architecture Decision (ADR)',
    description: 'Context, decision, and trade-offs',
    kind: 'insert',
    template:
      '### Decision: \n- **Context:** \n- **Choice:** \n- **Trade-offs:** \n',
  },
  {
    id: 'bug',
    label: 'Bug Postmortem',
    description: 'Symptom, root cause, and safeguard',
    kind: 'insert',
    template:
      '### Bug Trace\n- **Symptom:** \n- **Root Cause:** \n- **Fix & Guardrail:** \n',
  },
  {
    id: 'todo',
    label: 'Action Checklist',
    description: 'Interactive task items',
    kind: 'insert',
    template: '- [ ] \n- [ ] \n- [ ] \n',
  },
  {
    id: 'callout',
    label: 'Idea Callout',
    description: 'Highlighted insight block',
    kind: 'insert',
    template: '> [!IDEA] Creative Spark\n> \n',
  },
  {
    id: 'morning',
    label: 'Morning Ritual',
    description: 'Intention, deep-work block, curiosity',
    kind: 'insert',
    template:
      '## Morning Ritual\n- **One Big Thing:** \n- **Deep Work Window:** 90m\n- **Curiosity Thread:** \n',
  },
  {
    id: 'sketch',
    label: 'SVG Doodle / Diagram',
    description: 'Open creative canvas and embed SVG',
    kind: 'sketch',
  },
];
