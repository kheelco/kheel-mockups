#!/usr/bin/env node
// map-check.mjs — checks the interaction maps in Markdown files (or in files holding one block each).
//
//   node map-check.mjs <file|folder>... [--json]
//
// For every ```interaction-map block it reports what doesn't parse, what the checks find (errors and gaps),
// path references to files that don't exist (relative to the file holding the map), and map ids used twice.
// Flow cards are checked against the maps they stand for, among the maps checked: give the whole project space
// (a folder) so they can be found.
// Folders are searched for .md files. Exits 1 if there is any error; warnings alone don't fail.
// --json prints every map as data (the editor's model) instead of the report.
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { dirname, resolve, join, relative } from 'node:path';

const IM = createRequire(import.meta.url)('../assets/interaction-map.js');
const args = process.argv.slice(2);
const json = args.includes('--json');
const inputs = args.filter(a => !a.startsWith('--'));
if (!inputs.length) { console.error('usage: map-check.mjs <file|folder>... [--json]'); process.exit(2); }

const files = [];
const walk = p => {
  if (statSync(p).isDirectory()) {
    for (const n of readdirSync(p)) if (!n.startsWith('.') && n !== 'node_modules') { const q = join(p, n); if (statSync(q).isDirectory() || q.endsWith('.md')) walk(q); }
  } else files.push(p);
};
for (const i of inputs) { if (!existsSync(i)) { console.error(`✗ ${i}: no such file`); process.exit(2); } walk(i); }

// The blocks in a file, each with the line its text starts on. A file that isn't Markdown is one block.
function blocksOf(file, text) {
  if (!file.endsWith('.md') && /^\s*(%%.*\n\s*)*map\s/.test(text)) return [{ text, start: 1 }];
  const out = [], lines = text.replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)(`{3,}|~{3,})[ \t]*interaction-map[ \t]*$/);
    if (!m) continue;
    const body = []; let j = i + 1;
    while (j < lines.length && lines[j].trimEnd() !== m[1] + m[2] && lines[j].trim() !== m[2]) { body.push(lines[j].startsWith(m[1]) ? lines[j].slice(m[1].length) : lines[j]); j++; }
    out.push({ text: body.join('\n'), start: i + 2 }); i = j;
  }
  return out;
}

const isPath = r => r.startsWith('file:') || !/^[a-z][a-z0-9-]*:/.test(r);
const at = (file, start, msg) => msg.replace(/^Line (\d+): /, (_, n) => `${file}:${start + +n - 1}: `).replace(/^(?!\S+:\d+: )/, `${file}: `);

let errors = 0, warnings = 0, count = 0;
const seen = new Map(), maps = [];
for (const file of files) {
  const rel = relative(process.cwd(), file) || file;
  for (const b of blocksOf(file, readFileSync(file, 'utf8'))) {
    count++;
    const p = IM.parse(b.text);
    const e = [...p.errors], w = [...p.warnings];
    if (p.map) {
      const c = IM.check(p.map); e.push(...c.errors); w.push(...c.warnings);
      for (const card of p.map.cards)
        for (const r of [...card.refs, ...card.mockups, ...(card.source ? [card.source] : []), ...(card.target && card.target.startsWith('file:') ? [card.target] : [])])
          if (isPath(r) && !existsSync(resolve(dirname(file), r.replace(/^file:/, '').replace(/#.*$/, ''))))
            e.push(`${card.id}: "${r}" doesn't exist (relative to this file).`);
      if (seen.has(p.map.map)) e.push(`map id "${p.map.map}" is also used in ${seen.get(p.map.map)}.`); else seen.set(p.map.map, rel);
      maps.push({ file: rel, ...p.map });
    }
    errors += e.length; warnings += w.length;
    if (!json) {
      const name = p.map ? p.map.map : '(unreadable)';
      console.log(`${e.length ? '✗' : '✓'} ${rel} — ${name}: ${e.length} error${e.length === 1 ? '' : 's'}, ${w.length} warning${w.length === 1 ? '' : 's'}`);
      e.forEach(m => console.log('  error   ' + at(rel, b.start, m)));
      w.forEach(m => console.log('  warning ' + at(rel, b.start, m)));
    }
  }
}
// Flow cards against the maps they stand for, across every file checked.
const flows = IM.checkFlows(maps);
if (!json && flows.errors.length + flows.warnings.length) {
  console.log(`${flows.errors.length ? '✗' : '✓'} flow cards: ${flows.errors.length} error${flows.errors.length === 1 ? '' : 's'}, ${flows.warnings.length} warning${flows.warnings.length === 1 ? '' : 's'}`);
  flows.errors.forEach(m => console.log('  error   ' + m));
  flows.warnings.forEach(m => console.log('  warning ' + m));
}
errors += flows.errors.length; warnings += flows.warnings.length;
if (json) console.log(JSON.stringify(maps, null, 2));
else console.log(count ? `${count} map${count === 1 ? '' : 's'}, ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}` : 'No interaction maps found.');
process.exit(errors ? 1 : 0);
