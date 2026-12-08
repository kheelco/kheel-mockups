#!/usr/bin/env node
// map-image.mjs — draws interaction maps as images, as Mermaid and PlantUML do for their diagrams.
//
//   node map-image.mjs <file>... [--out <folder>] [--map <id>] [--png] [--theme light|dark]
//
// Each ```interaction-map block in the files (Markdown, or a file holding one block) becomes <map-id>.svg,
// written beside its file unless --out names a folder. --map draws only that map. --png also writes
// <map-id>.png at twice the size, which needs Playwright with a Chromium browser. A map with errors is not drawn.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const require = createRequire(import.meta.url);
const IM = require('../assets/interaction-map.js');
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : null; };
const flag = n => { const i = args.indexOf(n); return i >= 0 ? (args.splice(i, 1), true) : false; };
const out = opt('--out'), only = opt('--map'), theme = opt('--theme') || 'light', png = flag('--png');
if (!args.length || !['light', 'dark'].includes(theme)) { console.error('usage: map-image.mjs <file>... [--out <folder>] [--map <id>] [--png] [--theme light|dark]'); process.exit(2); }

const drawn = [];
let failed = 0;
for (const file of args) {
  if (!existsSync(file)) { console.error(`✗ ${file}: no such file`); failed++; continue; }
  const text = readFileSync(file, 'utf8');
  const blocks = file.endsWith('.md') ? IM.blocks(text) : [text];
  for (const b of blocks) {
    const p = IM.parse(b);
    if (!p.map) { console.error(`✗ ${file}: a block can't be read: ${p.errors[0]}`); failed++; continue; }
    if (only && p.map.map !== only) continue;
    const errors = [...p.errors, ...IM.check(p.map).errors];
    if (errors.length) { console.error(`✗ ${file} — ${p.map.map}: ${errors.length} error(s), not drawn. First: ${errors[0]}`); failed++; continue; }
    const dir = out || dirname(file); mkdirSync(dir, { recursive: true });
    const svg = IM.render(p.map, { theme, id: p.map.map });
    const path = join(dir, `${p.map.map}.svg`);
    writeFileSync(path, svg);
    drawn.push({ path, svg });
    console.log(`✓ ${relative(process.cwd(), path)}`);
  }
}
if (!only && !drawn.length && !failed) { console.error(`✗ no interaction maps in ${args.join(', ')}`); failed++; }
if (only && !drawn.length && !failed) { console.error(`✗ no map "${only}" in ${args.join(', ')}`); failed++; }

if (png && drawn.length) {
  let chromium;
  try { ({ chromium } = require('playwright')); }
  catch { try { ({ chromium } = await import('playwright')); } catch { console.error('✗ PNG needs Playwright (npm install playwright, then npx playwright install chromium). The SVGs were written.'); process.exit(1); } }
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  for (const d of drawn) {
    await page.setContent(`<!DOCTYPE html><body style="margin:0;background:${theme === 'dark' ? '#0f1115' : '#fff'}">${d.svg}</body>`);
    const target = d.path.replace(/\.svg$/, '.png');
    await (await page.$('svg')).screenshot({ path: target });
    console.log(`✓ ${relative(process.cwd(), target)}`);
  }
  await browser.close();
}
process.exit(failed ? 1 : 0);
