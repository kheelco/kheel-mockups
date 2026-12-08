#!/usr/bin/env node
// map-page.mjs — builds one self-contained HTML page of one or more interaction maps, to publish or open as a file.
//
//   node map-page.mjs <file>... --out <page.html> [--title "<title>"] [--map <id>]... [--theme light|dark|auto]
//
// Takes every ```interaction-map block in the files (Markdown, or a file holding one block), or only the maps
// named with --map, in the order given. The page carries the renderer and the maps' text, needs nothing else,
// and shows each map as an interactive canvas: click a card for its content, requirements and references;
// switch maps from the list (or with #<map-id> in the address); show a map's text; see its checks.
// Exits 1 if a map has errors (the page is still written, showing them).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, relative } from 'node:path';

const require = createRequire(import.meta.url);
const lib = require.resolve('../assets/interaction-map.js');
const IM = require(lib);
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : null; };
const out = opt('--out'), title = opt('--title'), theme = opt('--theme') || 'auto';
const only = []; let m; while ((m = opt('--map'))) only.push(m);
if (!out || !args.length || !['light', 'dark', 'auto'].includes(theme)) { console.error('usage: map-page.mjs <file>... --out <page.html> [--title "<title>"] [--map <id>]... [--theme light|dark|auto]'); process.exit(2); }

const maps = [];
let errors = 0;
for (const file of args) {
  if (!existsSync(file)) { console.error(`✗ ${file}: no such file`); process.exit(2); }
  const text = readFileSync(file, 'utf8');
  for (const b of (file.endsWith('.md') ? IM.blocks(text) : [text])) {
    const p = IM.parse(b);
    const id = p.map ? p.map.map : null;
    if (only.length && !only.includes(id)) continue;
    if (id && maps.some(x => x.id === id)) { console.error(`✗ map id "${id}" is used twice`); process.exit(1); }
    const e = [...p.errors, ...(p.map ? IM.check(p.map).errors : [])];
    errors += e.length;
    maps.push({ id: id || `map-${maps.length + 1}`, name: p.map ? p.map.name : '(unreadable map)', text: b });
    console.log(`${e.length ? '✗' : '✓'} ${relative(process.cwd(), file)} — ${id || '(unreadable)'}${e.length ? `: ${e.length} error(s), first: ${e[0]}` : ''}`);
  }
}
for (const id of only) if (!maps.some(x => x.id === id)) { console.error(`✗ no map "${id}"`); process.exit(1); }
if (!maps.length) { console.error('✗ no interaction maps found'); process.exit(1); }

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pageTitle = title || (maps.length === 1 ? maps[0].name : 'Interaction maps');
// Inline script text must not close its <script> element early.
const safe = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const data = JSON.stringify(maps.map(({ id, name, text }) => ({ id, name, text })));

const LIGHT = '--bg: #f6f7f9; --fg: #1d2330; --muted: #5d6675; --line: #dfe3ea; --panel: #fff; --accent: #2f6fb5;';
const DARK = '--bg: #0f1115; --fg: #e6e9ef; --muted: #9aa3b2; --line: #2a2f3a; --panel: #171a21; --accent: #7fb0e6;';
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pageTitle)}</title>
<style>
  :root { color-scheme: ${theme === 'auto' ? 'light dark' : theme}; ${theme === 'dark' ? DARK : LIGHT} }
  ${theme === 'auto' ? `@media (prefers-color-scheme: dark) { :root { ${DARK} } }` : ''}
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--bg); color: var(--fg); }
  header { padding: 18px 24px 10px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .sub { color: var(--muted); margin: 0; }
  nav { display: flex; flex-wrap: wrap; gap: 6px; padding: 6px 24px 12px; border-bottom: 1px solid var(--line); }
  nav a { padding: 5px 11px; border-radius: 999px; border: 1px solid var(--line); color: var(--fg); text-decoration: none; background: var(--panel); }
  nav a[aria-current="page"] { border-color: var(--accent); color: var(--accent); font-weight: 600; }
  main { padding: 16px 24px 32px; }
  #intro { margin: -4px 0 12px; }
  #intro:empty { display: none; }
  .bar { display: flex; align-items: baseline; gap: 12px; margin-bottom: 10px; }
  .bar h2 { font-size: 16px; margin: 0; }
  .bar button { margin-left: auto; font: inherit; padding: 4px 10px; border-radius: 6px; border: 1px solid var(--line); background: var(--panel); color: var(--fg); cursor: pointer; }
  pre.src { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 12px 14px; overflow: auto; font: 12.5px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; }
  pre.src[hidden] { display: none; }
</style>
</head>
<body>
<header><h1>${esc(pageTitle)}</h1>${maps.length > 1 ? `<p class="sub">${maps.length} interaction maps. Choose a map, then click a card to see what it holds.</p>` : '<p class="sub">Click a card to see what it holds.</p>'}</header>
${maps.length > 1 ? `<nav>${maps.map(x => `<a href="#${esc(x.id)}" data-id="${esc(x.id)}">${esc(x.name)}</a>`).join('')}</nav>` : ''}
<main>
  <div class="bar"><h2 id="name"></h2><button id="toggle" type="button">Show text</button></div>
  <p class="sub" id="intro"></p>
  <pre class="src" id="src" hidden></pre>
  <div id="canvas"></div>
</main>
<script>${safe(readFileSync(lib, 'utf8'))}</script>
<script>
(function () {
  var MAPS = ${safe(data)};
  var FLOWS = InteractionMap.checkFlows(MAPS.map(function (x) { return InteractionMap.parse(x.text).map; }));
  var canvas = document.getElementById('canvas'), src = document.getElementById('src'), toggle = document.getElementById('toggle');
  var view = null;
  function show() {
    var id = decodeURIComponent(location.hash.slice(1));
    var m = MAPS.filter(function (x) { return x.id === id; })[0] || MAPS[0];
    document.getElementById('name').textContent = MAPS.length > 1 ? m.name : '';
    src.textContent = m.text;
    var parsed = InteractionMap.parse(m.text);
    document.getElementById('intro').textContent = parsed.map && parsed.map.intro || '';
    document.querySelectorAll('nav a').forEach(function (a) { if (a.dataset.id === m.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    canvas.innerHTML = '';
    var mine = function (msg) { return msg.indexOf(m.id + ': ') === 0; };
    var more = { errors: FLOWS.errors.filter(mine), warnings: FLOWS.warnings.filter(mine) };
    view = InteractionMap.mount(canvas, m.text, { theme: ${JSON.stringify(theme)}, id: 'imap-' + m.id, checks: true, more: more,
      mapLink: function (id) { return MAPS.some(function (x) { return x.id === id; }) ? '#' + id : null; } });
  }
  toggle.addEventListener('click', function () { src.hidden = !src.hidden; toggle.textContent = src.hidden ? 'Show text' : 'Hide text'; });
  window.addEventListener('hashchange', show);
  show();
})();
</script>
</body>
</html>
`;
mkdirSync(dirname(out) || '.', { recursive: true });
writeFileSync(out, html);
console.log(`✓ ${relative(process.cwd(), out)} (${maps.length} map${maps.length === 1 ? '' : 's'}, ${Math.round(html.length / 1024)} KB)`);
process.exit(errors ? 1 : 0);
