// Makes one single file for the send-reminders Edge Function, for pasting into Supabase's editor when two files are a hassle.
// It joins index.ts and logic.ts: the imports, then the decisions (logic.ts), then the sender.
// Run: node scripts/bundle-function.mjs   ->   supabase/functions/send-reminders/single-file.ts
import { readFileSync, writeFileSync } from 'node:fs';

const dir = 'supabase/functions/send-reminders/';
const index = readFileSync(dir + 'index.ts', 'utf8').replace(/\r\n/g, '\n');
const logic = readFileSync(dir + 'logic.ts', 'utf8').replace(/\r\n/g, '\n');

const importLine = "import { localParts, planReminder, type Subscription } from './logic.ts';\n";
const at = index.indexOf(importLine);
if (at < 0) throw new Error('index.ts no longer imports logic.ts the expected way');

const before = index.slice(0, at); // header comments and the npm imports
const after = index.slice(at + importLine.length); // declare Deno, the handler, Deno.serve
const logicBody = logic.replace(/^\/\/[^\n]*\n/gm, (line) => (line.startsWith('// Hexagon study reminders, part 1') || line.startsWith('// Part 2') ? '' : line));

writeFileSync(dir + 'single-file.ts', `${before}\n// ---- the decisions (the same code as logic.ts) ----\n${logicBody.trim()}\n\n// ---- the sender ----${after}`);
console.log('Wrote ' + dir + 'single-file.ts');
