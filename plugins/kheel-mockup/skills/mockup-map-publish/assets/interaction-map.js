/* interaction-map.js — reads, checks, writes and draws interaction maps.
 *
 * One file, no dependencies. In a browser it defines `window.InteractionMap`; in Node, require() it.
 *
 *   parse(text)              → { map, errors, warnings }   the block as data (null map if it can't be read)
 *   toText(map)              → string                      the data written back as a block, in canonical form
 *   check(map)               → { errors, warnings }        the checks a map must pass and the gaps it reports
 *   checkFlows([map, …])     → { errors, warnings }        flow cards checked against the maps they stand for
 *   render(map, options)     → string                      the canvas as a self-contained SVG
 *   geometry(map)            → { width, height, lanes, cards, links, … }  where render() puts everything, for editors
 *                                                        (each card's box, cell, ports and edge: where its own links leave it)
 *   mount(element, input, options)                         an interactive canvas with card details
 *   blocks(markdown)         → [string]                    the interaction-map blocks in a Markdown file
 *
 * render options: { theme: 'light' | 'dark' | 'auto' | { <colour variable>: value, font }, id: 'prefix-for-ids' }
 * mount options: render's, plus { checks: false, onSelect(id), mapLink(mapId, reference) → href | null,
 *                more: { errors, warnings } }   (mapLink makes a flow card's map a link in its details)
 * Keep this file the same in every copy; it is the reference renderer for the interaction-map format.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.InteractionMap = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = '0.4.0';
  const UI = ['page', 'panel', 'form', 'dialog', 'message', 'email', 'sms', 'notification'];
  const KINDS = [...UI, 'process', 'flow', 'actor'];
  const FIELD_TYPES = ['text', 'long-text', 'email', 'password', 'number', 'money', 'date', 'time', 'choice', 'multi-choice', 'toggle', 'file', 'search'];
  const INFO_TYPES = ['text', 'number', 'money', 'date', 'time', 'status', 'image', 'link'];
  const LIST_FORMS = ['table', 'gallery', 'list'];
  const ID = '[a-z][a-z0-9-]*';
  const Q = '"((?:[^"\\\\]|\\\\.)*)"';
  const RE = {
    map: new RegExp(`^map\\s+(${ID})\\s+${Q}\\s*$`),
    lane: new RegExp(`^lane\\s+(${ID})\\s+${Q}\\s*$`),
    card: new RegExp(`^(${KINDS.join('|')})\\s+(${ID})\\s+${Q}(?:\\s*@\\s*(\\d+(?:\\.5)?)\\s*,\\s*(\\d+(?:\\.5)?))?(?:\\s+in\\s+(${ID}))?\\s*$`),
    use: /^use\s+/,
    link: new RegExp(`^(${ID})(?:\\.(${ID}))?\\s*(->|~>)\\s*(${ID})(?:\\s*:\\s*(.*?))?(?:\\s+(success|failure))?\\s*$`),
    content: new RegExp(`^(field|info|list|group)\\s+(${ID})\\s+${Q}((?:\\s+[a-z-]+)*)\\s*$`),
    action: new RegExp(`^action\\s+(${ID})\\s+${Q}\\s*$`),
    outcome: new RegExp(`^outcome\\s+(${ID})\\s+${Q}(?:\\s+(success|failure))?\\s*$`),
    condition: new RegExp(`^(needs|loads|when)\\s+(${ID})\\s+${Q}\\s*$`),
    req: /^req(?:\s+([A-Za-z0-9][\w.-]*))?\s*:\s*(.*)$/,
    reference: /^(?:[a-z][a-z0-9-]+:)?(?:"(?:[^"\\]|\\.)*"|\S+)$/
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const unquote = s => s.replace(/\\(["\\])/g, '$1');
  const quote = s => '"' + String(s).replace(/(["\\])/g, '\\$1') + '"';
  const isPort = x => x.type === 'action' || x.type === 'outcome' || x.type === 'condition';
  // A condition's tone is its kind's: a needs or loads link is where a failure goes; a when link has none.
  const toneOf = x => x.type === 'condition' ? (x.kind === 'when' ? null : 'failure') : (x.tone || null);
  // A UI element's conditions come before everything else on it, in their order.
  const ordered = items => [...items.filter(x => x.type === 'condition'), ...items.filter(x => x.type !== 'condition')];
  const allItems = card => card.items.flatMap(x => [x, ...(x.items || [])]);

  /* ------------------------------------------------------------------ parse */

  function tokens(s) { return (s.match(/(?:[a-z][a-z0-9-]+:)?"(?:[^"\\]|\\.)*"|\S+/g) || []); }

  const IDS = new WeakMap();
  const CONDS = new WeakMap();
  function parse(text) {
    const errors = [], warnings = [];
    let map = null, card = null, item = null, child = null, cont = null;
    const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    lines.forEach((raw, i) => {
      const ln = i + 1;
      let line = raw;
      { let q = false; for (let j = 0; j < line.length - 1; j++) { if (line[j] === '"' && line[j - 1] !== '\\') q = !q; if (!q && line[j] === '%' && line[j + 1] === '%') { line = line.slice(0, j); break; } } }
      if (!line.trim()) { cont = null; return; }
      const ind = line.match(/^ */)[0].length, t = line.trim();
      if (cont && ind > cont.indent) { cont.obj[cont.key] += ' ' + t; return; }
      cont = null;
      const err = m => errors.push(`Line ${ln}: ${m}`);
      let m;
      if (ind === 0) {
        card = item = child = null;
        if (!map) {
          if ((m = t.match(RE.map))) map = { map: m[1], name: unquote(m[2]), intro: null, actions: 'rows', content: 'key', source: null, lanes: [], cards: [], links: [] };
          else err('the block must start with a map line (map <id> "<name>").');
          return;
        }
        if ((m = t.match(RE.lane))) { map.lanes.push({ id: m[1], name: unquote(m[2]) }); return; }
        if ((m = t.match(RE.card))) {
          card = { kind: m[1], id: m[2], name: unquote(m[3]), at: m[4] != null ? { column: +m[4], row: +m[5] } : null, lane: m[6] || null,
            desc: null, reqs: [], refs: [], mockups: [], source: null, entry: false, exit: null, items: [], line: ln };
          if (m[1] === 'flow') card.target = null;
          map.cards.push(card); return;
        }
        if ((m = t.match(RE.link))) { map.links.push({ from: m[1], port: m[2] || null, arrow: m[3] === '~>' ? 'delivery' : 'step', to: m[4], label: m[5] || null, tone: m[6] || null, line: ln }); return; }
        if (RE.use.test(t)) { warnings.push(`Line ${ln}: "use" (a card kept elsewhere) isn't supported yet; the line is ignored.`); return; }
        err(`not understood: "${t}"`); return;
      }
      if (!map) return;
      if (!card) {
        if (map.cards.length || map.lanes.length) { err('an indented line with nothing to belong to.'); return; }
        if ((m = t.match(/^intro:\s*(.*)$/))) { map.intro = m[1]; cont = { obj: map, key: 'intro', indent: ind }; }
        else if ((m = t.match(/^actions:\s*(rows|labels)\s*$/))) map.actions = m[1];
        else if ((m = t.match(/^content:\s*(key|all|hidden)\s*$/))) map.content = m[1];
        else if ((m = t.match(/^source:\s*(.+)$/))) map.source = m[1].trim();
        else err(`not a map property: "${t}"`);
        return;
      }
      const addReq = (o, mm) => { const r = { id: mm[1] || null, text: mm[2] }; o.reqs.push(r); cont = { obj: r, key: 'text', indent: ind }; };
      // a card's item ids, kept as they are added, so a card with many items isn't scanned for each
      const ids = IDS.get(card) || (IDS.set(card, new Set()), IDS.get(card));
      const make = (o) => { if (ids.has(o.id)) { err(`"${o.id}" is already on ${card.id}.`); return null; } ids.add(o.id); return o; };
      const content = mm => {
        const type = mm[1], o = { type, id: mm[2], label: unquote(mm[3]) };
        const allowed = type === 'field' ? FIELD_TYPES : type === 'info' ? INFO_TYPES : type === 'list' ? LIST_FORMS : [];
        if (type === 'field') { o.fieldType = 'text'; o.required = false; }
        if (type === 'info') o.infoType = 'text';
        if (type === 'list') o.form = 'list';
        o.key = false;
        (mm[4] || '').trim().split(/\s+/).filter(Boolean).forEach(f => {
          if (f === 'key') o.key = true;
          else if (f === 'required' && type === 'field') o.required = true;
          else if (allowed.includes(f)) { if (type === 'field') o.fieldType = f; else if (type === 'info') o.infoType = f; else o.form = f; }
          else err(`"${f}" isn't a ${type === 'list' ? 'list form' : type === 'group' ? 'group flag' : type + ' type'}.`);
        });
        o.reqs = [];
        if (type === 'list') { o.items = []; o.empty = null; }
        if (type === 'group') o.items = [];
        return make(o);
      };
      // under an item inside a list or group
      if (child && ind > child.ind) { if ((m = t.match(RE.req))) addReq(child.o, m); else err(`only requirements go under a ${child.o.type}.`); return; }
      // inside a list or group
      if (item && item.o.items && ind > item.ind) {
        child = null;
        if ((m = t.match(RE.req))) { addReq(item.o, m); return; }
        if (item.o.type === 'list' && (m = t.match(/^empty:\s*(.*)$/))) { item.o.empty = m[1]; cont = { obj: item.o, key: 'empty', indent: ind }; return; }
        let o = null;
        if ((m = t.match(RE.content)) && (m[1] === 'field' || m[1] === 'info')) o = content(m);
        else if (item.o.type === 'list' && (m = t.match(RE.action))) o = make({ type: 'action', id: m[1], label: unquote(m[2]), reqs: [] });
        else { err(item.o.type === 'list' ? 'only fields, infos, actions, requirements and empty go inside a list.' : 'only fields, infos and requirements go inside a group.'); return; }
        if (o) { item.o.items.push(o); child = { o, ind }; }
        return;
      }
      // under a top-level item
      if (item && ind > item.ind) { if ((m = t.match(RE.req))) addReq(item.o, m); else err(`only requirements go under a ${item.o.type}.`); return; }
      item = child = null;
      const ui = UI.includes(card.kind);
      if ((m = t.match(RE.req))) addReq(card, m);
      else if ((m = t.match(/^desc:\s*(.*)$/))) { card.desc = m[1]; cont = { obj: card, key: 'desc', indent: ind }; }
      else if ((m = t.match(/^refs:\s*(.*)$/))) card.refs = tokens(m[1]);
      else if ((m = t.match(/^mockup:\s*(.*)$/))) card.mockups = tokens(m[1]);
      else if ((m = t.match(/^source:\s*(.+)$/))) card.source = m[1].trim();
      else if ((m = t.match(/^map:\s*(.+)$/))) { if (card.kind !== 'flow') err(`map: belongs on a flow card, not a ${card.kind}.`); else card.target = m[1].trim(); }
      else if (t === 'entry') { if (card.kind === 'actor') err('an actor can\'t be an entry.'); else card.entry = true; }
      else if ((m = t.match(new RegExp(`^exit\\s+(${ID})\\s*$`)))) { if (card.kind === 'actor') err('an actor can\'t be an exit.'); else card.exit = m[1]; }
      else if ((m = t.match(RE.content))) {
        if (!ui) { err(`content belongs on a UI element, not a ${card.kind}.`); return; }
        const o = content(m); if (o) { card.items.push(o); item = { o, ind }; }
      }
      else if ((m = t.match(RE.action))) {
        if (!ui) { err(`an action belongs on a UI element, not a ${card.kind}.`); return; }
        const o = make({ type: 'action', id: m[1], label: unquote(m[2]), reqs: [] }); if (o) { card.items.push(o); item = { o, ind }; }
      }
      else if ((m = t.match(RE.condition))) {
        if (!ui) { err(`a condition belongs on a UI element, not a ${card.kind}.`); return; }
        const o = make({ type: 'condition', kind: m[1], id: m[2], label: unquote(m[3]), reqs: [] });
        // Conditions come first, in their order: a count per card says where the next goes.
        if (o) { const at = CONDS.get(card) || 0; card.items.splice(at, 0, o); CONDS.set(card, at + 1); item = { o, ind }; }
      }
      else if ((m = t.match(RE.outcome))) {
        if (card.kind !== 'process' && card.kind !== 'flow') { err(`an outcome belongs on a process or a flow, not a ${card.kind}.`); return; }
        const o = make({ type: 'outcome', id: m[1], label: unquote(m[2]), tone: m[3] || null, reqs: [] }); if (o) { card.items.push(o); item = { o, ind }; }
      }
      else err(`not a card property: "${t}"`);
    });
    if (map) strip(map);
    return { map, errors, warnings };
  }
  // line numbers are kept out of the data but remembered for messages
  const LINES = new WeakMap();
  function strip(map) { [...map.cards, ...map.links].forEach(o => { LINES.set(o, o.line); delete o.line; }); }
  const lineOf = o => LINES.get(o) ? `Line ${LINES.get(o)}: ` : '';

  /* ------------------------------------------------------------------ write back */

  function toText(map) {
    const out = [`map ${map.map} ${quote(map.name)}`];
    if (map.intro) out.push(`  intro: ${map.intro}`);
    if (map.actions && map.actions !== 'rows') out.push(`  actions: ${map.actions}`);
    if (map.content && map.content !== 'key') out.push(`  content: ${map.content}`);
    if (map.source) out.push(`  source: ${map.source}`);
    if (map.lanes.length) { out.push(''); map.lanes.forEach(l => out.push(`lane ${l.id} ${quote(l.name)}`)); }
    const reqs = (list, pad) => list.forEach(r => out.push(`${pad}req${r.id ? ' ' + r.id : ''}: ${r.text}`));
    const item = (x, pad) => {
      if (x.type === 'field') out.push(`${pad}field ${x.id} ${quote(x.label)}${x.fieldType && x.fieldType !== 'text' ? ' ' + x.fieldType : ''}${x.required ? ' required' : ''}${x.key ? ' key' : ''}`);
      else if (x.type === 'info') out.push(`${pad}info ${x.id} ${quote(x.label)}${x.infoType && x.infoType !== 'text' ? ' ' + x.infoType : ''}${x.key ? ' key' : ''}`);
      else if (x.type === 'list') out.push(`${pad}list ${x.id} ${quote(x.label)}${x.form && x.form !== 'list' ? ' ' + x.form : ''}${x.key ? ' key' : ''}`);
      else if (x.type === 'group') out.push(`${pad}group ${x.id} ${quote(x.label)}${x.key ? ' key' : ''}`);
      else if (x.type === 'action') out.push(`${pad}action ${x.id} ${quote(x.label)}`);
      else if (x.type === 'outcome') out.push(`${pad}outcome ${x.id} ${quote(x.label)}${x.tone ? ' ' + x.tone : ''}`);
      else if (x.type === 'condition') out.push(`${pad}${x.kind} ${x.id} ${quote(x.label)}`);
      reqs(x.reqs || [], pad + '  ');
      (x.items || []).forEach(k => item(k, pad + '  '));
      if (x.type === 'list' && x.empty) out.push(`${pad}  empty: ${x.empty}`);
    };
    map.cards.forEach(c => {
      out.push('');
      out.push(`${c.kind} ${c.id} ${quote(c.name)}${c.at ? ` @ ${c.at.column},${c.at.row}` : ''}${c.lane ? ` in ${c.lane}` : ''}`);
      if (c.desc) out.push(`  desc: ${c.desc}`);
      reqs(c.reqs, '  ');
      if (c.refs && c.refs.length) out.push(`  refs: ${c.refs.join(' ')}`);
      if (c.mockups && c.mockups.length) out.push(`  mockup: ${c.mockups.join(' ')}`);
      if (c.source) out.push(`  source: ${c.source}`);
      if (c.target) out.push(`  map: ${c.target}`);
      if (c.entry) out.push('  entry');
      if (c.exit) out.push(`  exit ${c.exit}`);
      ordered(c.items).forEach(x => item(x, '  '));
    });
    if (map.links.length) {
      out.push('');
      map.links.forEach(l => out.push(`${l.from}${l.port ? '.' + l.port : ''} ${l.arrow === 'delivery' ? '~>' : '->'} ${l.to}${l.label ? ' : ' + l.label : ''}${l.tone ? ' ' + l.tone : ''}`));
    }
    return out.join('\n') + '\n';
  }

  /* ------------------------------------------------------------------ check and place */

  // Resolves links and places cards without @; returns the view the drawing uses.
  function resolve(map) {
    const errors = [], warnings = [], byId = {}, hasLanes = map.lanes.length > 0;
    map.cards.forEach(c => {
      if (byId[c.id]) errors.push(`${lineOf(c)}card id "${c.id}" is used twice.`); else byId[c.id] = c;
      if (!KINDS.includes(c.kind)) errors.push(`${lineOf(c)}"${c.kind}" isn't a kind of card.`);
      if (hasLanes && !c.lane) errors.push(`${lineOf(c)}${c.id} needs a lane ("in …").`);
      if (c.lane && !map.lanes.some(l => l.id === c.lane)) errors.push(`${lineOf(c)}lane "${c.lane}" isn't declared.`);
      if (!hasLanes && c.lane) errors.push(`${lineOf(c)}the map has no lanes.`);
      [...c.refs, ...c.mockups, ...(c.source ? [c.source] : []), ...(c.target ? [c.target] : [])].forEach(r => { if (!RE.reference.test(r)) errors.push(`${lineOf(c)}"${r}" isn't a reference.`); });
      if (c.kind === 'flow' && !c.target) errors.push(`${lineOf(c)}flow ${c.id} needs the map it stands for ("map: <map-id>").`);
    });
    const links = [];
    map.links.forEach(l => {
      const a = byId[l.from], b = byId[l.to];
      if (!a) { errors.push(`${lineOf(l)}no card "${l.from}".`); return; }
      if (!b) { errors.push(`${lineOf(l)}no card "${l.to}".`); return; }
      let p = null;
      if (l.port) {
        p = allItems(a).find(x => x.id === l.port && isPort(x));
        if (!p) { errors.push(`${lineOf(l)}${l.from} has no action, outcome or condition "${l.port}".`); return; }
        if (l.tone && toneOf(p) && l.tone !== toneOf(p)) errors.push(`${lineOf(l)}the link says ${l.tone} but the ${p.type === 'condition' ? p.kind + ' condition is' : 'outcome says'} ${toneOf(p)}.`);
      }
      links.push({ m: l, a, b, p, kind: l.arrow === 'delivery' ? 'deliv' : (l.tone || (p && toneOf(p)) || 'step') });
    });
    map.cards.forEach(c => {
      const out = links.filter(l => l.a === c), inn = links.filter(l => l.b === c);
      if (!out.length && !inn.length) warnings.push(`${c.id} is linked to nothing.`);
      const nowhere = { needs: 'when it isn\'t met', loads: 'when it can\'t be retrieved', when: 'when it is true' };
      allItems(c).filter(isPort).forEach(p => { if (!out.some(l => l.p === p)) warnings.push(p.type === 'condition' ? `${c.id}.${p.id} has nowhere to go ${nowhere[p.kind]}.` : `${c.id}.${p.id} starts no link.`); });
      if (c.kind === 'process' && !out.length) warnings.push(`process ${c.id} leads nowhere.`);
      if (c.kind === 'process' && out.length && out.every(l => l.b.kind === 'process')) warnings.push(`process ${c.id} never reaches a UI element.`);
      if (c.kind === 'actor') out.forEach(l => { if (!UI.includes(l.b.kind) && l.b.kind !== 'flow') warnings.push(`actor ${c.id} should reach a UI element, not ${l.b.id}.`); });
      if (c.kind === 'form' && !allItems(c).some(x => x.type === 'field')) warnings.push(`form ${c.id} has no field.`);
      c.items.forEach(x => { if (x.items && !x.items.length) warnings.push(`${x.type} ${c.id}.${x.id} has nothing inside it.`); });
    });
    links.forEach(l => { if (l.m.arrow === 'delivery' && !['email', 'sms', 'notification'].includes(l.b.kind)) warnings.push(`delivery to ${l.b.id}, which isn't an email, text or notification.`); });
    // placement
    const pos = new Map(), taken = {};
    const key = (c, col, row) => `${c.lane || ''}|${col}|${row}`;
    const occupy = (c, col, row) => {
      // a half step overlaps both neighbouring cells
      const cs = col % 1 ? [col - .5, col + .5] : [col], rs = row % 1 ? [row - .5, row + .5] : [row];
      for (const x of cs) for (const y of rs) { const k = key(c, x, y); if (taken[k] && taken[k] !== c) return taken[k]; }
      for (const x of cs) for (const y of rs) taken[key(c, x, y)] = c;
      return null;
    };
    map.cards.forEach(c => { if (c.at) { const o = occupy(c, c.at.column, c.at.row); if (o) errors.push(`${lineOf(c)}${c.id} is in the same place as ${o.id}.`); pos.set(c, { col: c.at.column, row: c.at.row }); } });
    const free = (c, col, row) => !taken[key(c, col, row)];
    const place = (c, col, row) => { while (!free(c, col, row)) row++; occupy(c, col, row); pos.set(c, { col, row, auto: true }); warnings.push(`${c.id} was placed by the renderer at ${col},${row}.`); };
    let pending = map.cards.filter(c => !c.at);
    for (let guard = 0; pending.length && guard < 500; guard++) {
      const before = pending.length;
      pending.forEach(c => {
        const first = links.find(l => l.b === c && pos.has(l.a));
        if (first) { const p = pos.get(first.a); place(c, Math.floor(p.col) + 1, first.a.lane === c.lane ? Math.floor(p.row) : 0); }
        else if (!links.some(l => l.b === c)) place(c, 0, 0);
      });
      pending = pending.filter(c => !pos.has(c));
      if (pending.length === before) { place(pending[0], 0, 0); pending.shift(); }
    }
    return { errors, warnings, links, pos, byId };
  }

  function check(map) { const r = resolve(map); return { errors: r.errors, warnings: r.warnings }; }

  // The map id a flow card's map: names, when it is one this tool can look up: a bare map id, or file:<path>#<id>.
  function flowTarget(ref) {
    if (!ref) return null;
    let m;
    if ((m = ref.match(/^file:[^#]*#([a-z][a-z0-9-]*)$/))) return m[1];
    if (/^[a-z][a-z0-9-]*$/.test(ref)) return ref;
    return null;
  }
  // Checks the flow cards of several maps against the maps they stand for: each outcome of a flow card is one of
  // its map's exits, and each exit is an outcome. Messages start with the map holding the flow card.
  function checkFlows(maps) {
    const errors = [], warnings = [], byId = {};
    maps.filter(Boolean).forEach(m => { byId[m.map] = m; });
    const targets = m => m.cards.filter(c => c.kind === 'flow').map(c => flowTarget(c.target)).filter(Boolean);
    maps.filter(Boolean).forEach(m => m.cards.filter(c => c.kind === 'flow').forEach(c => {
      const id = flowTarget(c.target);
      if (!id) return;                       // an id in another system: not ours to check
      const sub = byId[id];
      if (!sub) { warnings.push(`${m.map}: flow ${c.id} stands for map "${id}", which isn't among the maps checked.`); return; }
      const exits = [...new Set(sub.cards.filter(k => k.exit).map(k => k.exit))];
      const outs = c.items.filter(x => x.type === 'outcome').map(x => x.id);
      outs.forEach(o => { if (!exits.includes(o)) errors.push(`${m.map}: flow ${c.id} has outcome "${o}", but map ${id} has no exit "${o}".`); });
      exits.forEach(e => { if (!outs.includes(e)) warnings.push(`${m.map}: map ${id} has exit "${e}", which flow ${c.id} has no outcome for.`); });
    }));
    // maps that stand for each other in a loop are allowed (sign-in and reset lead to each other), but reported
    const seen = new Set();
    maps.filter(Boolean).forEach(m => {
      const walk = (id, path) => { if (path.includes(id)) { const loop = path.slice(path.indexOf(id)).concat(id).join(' → '); if (!seen.has(loop)) { seen.add(loop); if (id === m.map) warnings.push(`${m.map}: its flow cards lead back to it (${loop}).`); } return; } const n = byId[id]; if (n) targets(n).forEach(t => walk(t, path.concat(id))); };
      targets(m).forEach(t => walk(t, [m.map]));
    });
    return { errors, warnings };
  }

  /* ------------------------------------------------------------------ what a card shows */

  const ROWH = 24, CARD = 176;
  function pick(items, mode) {
    if (mode === 'all') return new Set(items);
    const keyed = items.filter(x => x.key || (x.type === 'group' && x.items.some(k => k.key)));
    if (keyed.length) return new Set(keyed);
    return new Set(items.length <= 5 ? items : items.slice(0, 4));
  }
  function tally(items) {
    let f = 0, i = 0, l = 0;
    items.forEach(x => { if (x.type === 'field') f++; else if (x.type === 'info') i++; else if (x.type === 'list') l++; else if (x.type === 'group') x.items.forEach(k => k.type === 'field' ? f++ : i++); });
    const p = []; if (f) p.push(`${f} field${f > 1 ? 's' : ''}`); if (i) p.push(`${i} info${i > 1 ? 's' : ''}`); if (l) p.push(`${l} list${l > 1 ? 's' : ''}`); return p;
  }
  const more = items => { const p = tally(items); return p.length === 1 ? '+' + p[0].replace(/^(\d+) /, '$1 more ') : '+' + p.join(', '); };
  function rowsOf(card, map) {
    const mode = map.content || 'key', acts = map.actions !== 'labels', out = []; let y = 0;
    const add = (it, depth, count) => { const h = isPort(it) ? ROWH : it.type === 'summary' ? 18 : it.items ? 22 : 20; out.push({ it, depth, y, h, count }); y += h; };
    const level = (items, depth) => {
      const cont = items.filter(x => !isPort(x)), shown = mode === 'hidden' ? new Set() : pick(cont, mode), hidden = cont.filter(x => !shown.has(x));
      let last = -1; items.forEach((x, i) => { if (shown.has(x)) last = i; });
      let done = !hidden.length;
      const sum = () => { if (!done && mode !== 'hidden') { add({ type: 'summary', label: more(hidden) }, depth); done = true; } };
      if (last < 0) sum();
      items.forEach((x, i) => {
        if (isPort(x)) { if (acts || x.type === 'condition') add(x, depth); }
        else if (shown.has(x)) {
          if (x.type === 'group') {
            const ks = mode === 'all' || x.key ? x.items : x.items.filter(k => k.key), rest = x.items.filter(k => !ks.includes(k));
            add(x, depth, ks.length ? '' : tally(x.items).join(', ')); ks.forEach(k => add(k, depth + 1));
            if (ks.length && rest.length) add({ type: 'summary', label: more(rest) }, depth + 1);
          } else if (x.type === 'list') { add(x, depth); level(x.items, depth + 1); }
          else add(x, depth);
        } else if (mode === 'hidden' && x.items && acts) x.items.filter(isPort).forEach(k => add(k, depth));
        if (i === last) sum();
      });
    };
    level(ordered(card.items), 0);
    return { rows: out, height: y };
  }

  /* ------------------------------------------------------------------ drawing */

  const THEMES = {
    light: '--bg:#F7F8FA;--surface:#FFFFFF;--sunk:#EFF2F6;--line:#DBE1EA;--ink:#1B2533;--ink2:#4A5668;--ink3:#6E7A8C;--accent:#2F6FB0;--accent-soft:#EAF2FA;--ok:#2F7D5B;--ok-soft:#E6F4EC;--bad:#C0392B;--bad-soft:#FBEAE8;--proc:#2B3645;--on-proc:#FFFFFF;--on-proc2:#C5CEDA;--proc-row:#3A4657',
    dark: '--bg:#11161E;--surface:#19212C;--sunk:#151C25;--line:#2E3A4A;--ink:#E8EDF4;--ink2:#B5BFCD;--ink3:#8794A6;--accent:#6AA6E0;--accent-soft:#1C3046;--ok:#6FCB9F;--ok-soft:#173528;--bad:#F08A7E;--bad-soft:#3A1D1A;--proc:#C9D3E0;--on-proc:#11161E;--on-proc2:#3A4656;--proc-row:#B5C0CF'
  };
  // A theme given as an object names colours by the variables above without their dashes ({ bg: '#fff', ink: '#222' }),
  // each over the light theme's, and may give a font (a CSS font-family list); a host application uses it to draw the
  // canvas in its own colours.
  const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
  const cssValue = v => String(v).replace(/[;{}<>]/g, '');
  function css(theme, scope) {
    let vars, font = FONT;
    if (theme && typeof theme === 'object') {
      const own = Object.keys(theme).filter(k => k !== 'font' && /^[a-z][a-z0-9-]*$/.test(k)).map(k => `--${k}:${cssValue(theme[k])}`).join(';');
      vars = `${scope}{${THEMES.light}${own ? ';' + own : ''}}`;
      if (theme.font) font = cssValue(theme.font);
    } else vars = theme === 'auto' ? `${scope}{${THEMES.light}}@media (prefers-color-scheme: dark){${scope}{${THEMES.dark}}}` : `${scope}{${THEMES[theme] || THEMES.light}}`;
    return vars + `
${scope}{font-family:${font}}
${scope} text{fill:var(--ink);font-family:inherit}
${scope} .bg{fill:var(--bg)}
${scope} .lane-a{fill:var(--surface)}${scope} .lane-b{fill:var(--sunk)}${scope} .lane-t{font-size:12.5px;font-weight:600;fill:var(--ink2)}${scope} .lane-l{stroke:var(--line)}
${scope} .c-card{fill:var(--surface);stroke:var(--line);stroke-width:1.2}
${scope} .c-strip{fill:var(--sunk)}${scope} .c-bar{fill:var(--line)}${scope} .c-acc{fill:var(--accent)}${scope} .c-ok{fill:var(--ok)}${scope} .c-bad{fill:var(--bad)}
${scope} .c-env{fill:none;stroke:var(--ink3);stroke-width:1.4}
${scope} .c-name{font-size:12.5px;font-weight:650}${scope} .c-kind{font-size:11px;fill:var(--ink3)}
${scope} .c-row{fill:var(--sunk)}${scope} .c-rowt{font-size:11.5px;fill:var(--ink2)}
${scope} .c-cont{font-size:11.5px}${scope} .c-listt{font-size:11.5px;font-weight:650}${scope} .c-type{font-size:10px;fill:var(--ink3)}
${scope} .c-sum{font-size:11px;font-style:italic;fill:var(--ink3)}${scope} .c-gl{stroke:var(--ink3);fill:none}
${scope} .c-port{fill:var(--ink2)}
${scope} .c-cond{fill:var(--accent-soft)}${scope} .c-condt{font-size:11.5px;fill:var(--ink)}${scope} .c-cg{fill:none;stroke:var(--accent);stroke-width:1.3}
${scope} .c-req{fill:var(--accent-soft)}${scope} .c-reqt{font-size:10px;font-weight:650;fill:var(--accent)}
${scope} .c-proc{fill:var(--proc)}${scope} .c-pname{font-size:12.5px;font-weight:650;fill:var(--on-proc)}${scope} .c-pkind{font-size:11px;fill:var(--on-proc2)}
${scope} .c-prow{fill:var(--proc-row)}${scope} .c-prowt{font-size:11.5px;fill:var(--on-proc)}
${scope} .c-act{stroke:var(--ink);stroke-width:1.8;fill:none}${scope} .c-acth{fill:var(--surface);stroke:var(--ink);stroke-width:1.8}
${scope} .c-use{fill:none;stroke:var(--ink3);stroke-dasharray:4 3}
${scope} .l .ln{fill:none;stroke-width:1.6}
${scope} .l.step .ln{stroke:var(--ink2)}${scope} .l.deliv .ln{stroke:var(--ink3);stroke-dasharray:5 4}
${scope} .l.success .ln{stroke:var(--ok)}${scope} .l.failure .ln{stroke:var(--bad)}
${scope} .l rect{fill:var(--surface);stroke:var(--line)}
${scope} .l.success rect{fill:var(--ok-soft);stroke:none}${scope} .l.success text{fill:var(--ok)}
${scope} .l.failure rect{fill:var(--bad-soft);stroke:none}${scope} .l.failure text{fill:var(--bad)}
${scope} .l text{font-size:11px;font-weight:500}${scope} .l.deliv text{fill:var(--ink3);font-style:italic}
${scope} .mk-step{fill:var(--ink2)}${scope} .mk-deliv{fill:var(--ink3)}${scope} .mk-success{fill:var(--ok)}${scope} .mk-failure{fill:var(--bad)}`;
  }
  const trunc = (s, n) => s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s;

  function poly(p, r = 8) {
    const q = [p[0]];
    for (let i = 1; i < p.length; i++) { const a = q[q.length - 1]; if (Math.abs(a[0] - p[i][0]) < .5 && Math.abs(a[1] - p[i][1]) < .5) continue; q.push(p[i]); }
    const z = [q[0]];
    for (let i = 1; i < q.length - 1; i++) { const a = z[z.length - 1], b = q[i], c = q[i + 1]; if ((Math.abs(a[0] - b[0]) < .5 && Math.abs(b[0] - c[0]) < .5) || (Math.abs(a[1] - b[1]) < .5 && Math.abs(b[1] - c[1]) < .5)) continue; z.push(b); }
    if (q.length > 1) z.push(q[q.length - 1]);
    let d = `M${z[0][0]},${z[0][1]}`;
    for (let i = 1; i < z.length - 1; i++) {
      const [x0, y0] = z[i - 1], [x1, y1] = z[i], [x2, y2] = z[i + 1];
      const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1), rr = Math.min(r, l1 / 2, l2 / 2);
      d += ` L${x1 - (x1 - x0) / l1 * rr},${y1 - (y1 - y0) / l1 * rr} Q${x1},${y1} ${x1 + (x2 - x1) / l2 * rr},${y1 + (y2 - y1) / l2 * rr}`;
    }
    const e = z[z.length - 1];
    return { d: d + ` L${e[0]},${e[1]}`, pts: z };
  }

  function sketch(v, tone) {
    const { x, y, w } = v, k = v.m.kind, cx = x + w / 2;
    let s = `<path class="c-strip" d="M${x + .6},${y + 10} a9.4,9.4 0 0 1 9.4,-9.4 h${w - 21.2} a9.4,9.4 0 0 1 9.4,9.4 v30 h${-(w - 1.2)}z"/>`;
    if (k === 'form') s += `<rect class="c-bar" x="${cx - 52}" y="${y + 9}" width="104" height="8" rx="3"/><rect class="c-card" x="${cx - 52}" y="${y + 21}" width="70" height="11" rx="3"/><rect class="c-acc" x="${cx + 22}" y="${y + 21}" width="30" height="11" rx="3"/>`;
    else if (k === 'email' || k === 'sms') s += `<rect class="c-card" x="${cx - 16}" y="${y + 9}" width="32" height="22" rx="3"/><path class="c-env" d="M${cx - 16},${y + 11} l16,11 l16,-11"/>`;
    else if (k === 'page') s += `<rect class="c-card" x="${cx - 40}" y="${y + 7}" width="80" height="27" rx="3"/><rect class="c-bar" x="${cx - 40}" y="${y + 7}" width="80" height="6"/><rect class="c-bar" x="${cx - 34}" y="${y + 17}" width="14" height="13" rx="2"/><rect class="c-bar" x="${cx - 16}" y="${y + 18}" width="48" height="4" rx="2"/><rect class="c-bar" x="${cx - 16}" y="${y + 25}" width="36" height="4" rx="2"/>`;
    else if (k === 'dialog') s += `<rect class="c-bar" x="${cx - 44}" y="${y + 6}" width="88" height="30" rx="3" opacity=".55"/><rect class="c-card" x="${cx - 28}" y="${y + 10}" width="56" height="22" rx="3"/><rect class="c-acc" x="${cx + 4}" y="${y + 24}" width="18" height="5" rx="2"/>`;
    else if (k === 'panel') s += `<rect class="c-card" x="${cx - 40}" y="${y + 7}" width="80" height="27" rx="3"/><rect class="c-bar" x="${cx - 34}" y="${y + 13}" width="40" height="4" rx="2"/><rect class="c-bar" x="${cx - 34}" y="${y + 21}" width="68" height="4" rx="2"/><rect class="c-bar" x="${cx - 34}" y="${y + 28}" width="52" height="3" rx="1.5"/>`;
    else if (k === 'flow') { s += `<rect class="c-card" x="${cx - 36}" y="${y + 13}" width="44" height="20" rx="3"/><rect class="c-card" x="${cx - 32}" y="${y + 10}" width="44" height="20" rx="3"/><rect class="c-card" x="${cx - 28}" y="${y + 7}" width="44" height="20" rx="3"/><path class="c-env" d="M${cx + 24},${y + 26} l12,-12 m-8,0 h8 v8"/>`; }
    else if (k === 'notification') s += `<rect class="c-card" x="${cx - 40}" y="${y + 10}" width="80" height="20" rx="10"/><circle class="c-acc" cx="${cx - 29}" cy="${y + 20}" r="5"/><rect class="c-bar" x="${cx - 20}" y="${y + 17}" width="48" height="5" rx="2"/>`;
    else s += `<circle class="${tone === 'success' ? 'c-ok' : tone === 'failure' ? 'c-bad' : 'c-acc'}" cx="${cx - 30}" cy="${y + 20}" r="8"/><rect class="c-bar" x="${cx - 16}" y="${y + 14}" width="52" height="5" rx="2"/><rect class="c-bar" x="${cx - 16}" y="${y + 23}" width="38" height="4" rx="2"/>`;
    return s;
  }

  function glyph(it, x, y) {
    const k = 'class="c-gl"';
    if (it.type === 'field') return `<rect ${k} x="${x}" y="${y + 4}" width="12" height="10" rx="2" stroke-width="1.3"/><path ${k} d="M${x + 3},${y + 9} h4" stroke-width="1.3"/>`;
    if (it.type === 'info') return `<circle ${k} cx="${x + 6}" cy="${y + 9}" r="5.5" stroke-width="1.3"/><path ${k} d="M${x + 6},${y + 8} v4 M${x + 6},${y + 6} v.5" stroke-width="1.5" stroke-linecap="round"/>`;
    if (it.type === 'group') return `<path ${k} d="M${x + 3},${y + 4} h-3 v11 h3 M${x + 9},${y + 4} h3 v11 h-3" stroke-width="1.3"/>`;
    if (it.form === 'table') return `<rect ${k} x="${x}" y="${y + 4}" width="12" height="11" rx="1.5" stroke-width="1.3"/><path ${k} d="M${x},${y + 8} h12 M${x},${y + 11.5} h12 M${x + 5},${y + 4} v11" stroke-width="1"/>`;
    if (it.form === 'gallery') return `<path ${k} d="M${x},${y + 4}h5v5h-5z M${x + 7},${y + 4}h5v5h-5z M${x},${y + 11}h5v5h-5z M${x + 7},${y + 11}h5v5h-5z" stroke-width="1.2"/>`;
    return `<path ${k} d="M${x},${y + 5} h2 M${x + 4},${y + 5} h8 M${x},${y + 9.5} h2 M${x + 4},${y + 9.5} h8 M${x},${y + 14} h2 M${x + 4},${y + 14} h8" stroke-width="1.4"/>`;
  }

  // Lays out a resolved map: cards' boxes, lanes, lines and labels. Shared by render() and mount().
  function layout(map, R) {
    const hasL = map.lanes.length > 0, LH = hasL ? 120 : 0;
    const CW = map.actions === 'labels' ? 310 : map.links.some(l => l.label) ? 290 : 248;
    const V = new Map();
    map.cards.forEach(c => {
      const r = rowsOf(c, map), p = R.pos.get(c);
      const h = c.kind === 'process' ? (r.rows.length ? 50 + r.height + 6 : 54) : c.kind === 'actor' ? 84 : 90 + (r.rows.length ? r.height + 6 : 4);
      V.set(c, { m: c, rows: r.rows, h, col: p.col, row: p.row, auto: !!p.auto });
    });
    const CH = Math.max(60, ...[...V.values()].map(v => v.h)) + 52;
    const lanes = (hasL ? map.lanes : [{ id: null, name: '' }]).map(l => ({ id: l.id, name: l.name }));
    let top = 0;
    lanes.forEach(L => { const rows = Math.max(1, ...[...V.values()].filter(v => (v.m.lane || null) === L.id).map(v => Math.ceil(v.row + 1))); L.top = top; L.rows = rows; L.h = rows * CH; top += L.h; });
    const H = Math.max(top, CH), cols = Math.max(1, ...[...V.values()].map(v => Math.ceil(v.col + 1))), W = LH + cols * CW;
    V.forEach(v => {
      const L = lanes.find(l => l.id === (v.m.lane || null)) || lanes[0];
      v.w = CARD; v.x = LH + v.col * CW + (CW - CARD) / 2; v.y = L.top + v.row * CH + 26; v.cx = v.x + CARD / 2;
      v.cl = LH + v.col * CW; v.cr = v.cl + CW;
      v.headY = v.m.kind === 'process' ? v.y + (v.h > 54 ? 24 : 27) : v.m.kind === 'actor' ? v.y + 34 : v.y + 56;
      v.rowsTop = v.m.kind === 'process' ? v.y + 50 : v.y + 90;
    });
    const hs = [...new Set(lanes.flatMap(L => Array.from({ length: L.rows + 1 }, (_, r) => L.top + r * CH)))];
    const used = {};
    const off = (key, share) => { const u = used[key] = used[key] || { n: 0, by: {} }; if (share && u.by[share] != null) return u.by[share]; const n = u.n++; const o = n === 0 ? 0 : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 9; if (share) u.by[share] = o; return o; };
    const blocked = (y, x1, x2, skip) => [...V.values()].some(v => !skip.includes(v) && v.x < Math.max(x1, x2) && v.x + v.w > Math.min(x1, x2) && y > v.y - 6 && y < v.y + v.h + 6);
    const L = R.links.map(l => ({ ...l, va: V.get(l.a), vb: V.get(l.b) }));
    const arrive = {};
    L.forEach(l => { l.fwd = l.vb.col > l.va.col; l.side = l.fwd ? 'L' : 'R'; (arrive[l.b.id + l.side] = arrive[l.b.id + l.side] || []).push(l); });
    Object.values(arrive).forEach(arr => arr.forEach((l, i) => { l.ty = l.vb.headY + (l.side === 'L' ? -8 : 10) + (i - (arr.length - 1) / 2) * 12; }));
    L.forEach(l => {
      const a = l.va, b = l.vb, exitR = b.col >= a.col;
      const pr = l.p ? a.rows.find(x => x.it === l.p) : null;
      const py = pr ? a.rowsTop + pr.y + pr.h / 2 - 2 : a.headY + (b.col > a.col ? -8 : 10);
      const sx = exitR ? a.x + a.w : a.x;
      l.exit = { x: sx, y: py, right: exitR, row: !!pr };
      const gx = exitR ? a.cr : a.cl, gA = gx + off('v' + gx, l.a.id + '.' + (l.m.port || ''));
      const tx = l.side === 'L' ? b.x : b.x + b.w, ty = l.ty;
      let pts;
      if (l.fwd && Math.abs(py - ty) < 1 && !blocked(py, sx, tx, [a, b])) pts = [[sx, py], [tx, ty]];
      else if (l.fwd && b.col === a.col + 1) pts = [[sx, py], [gA, py], [gA, ty], [tx, ty]];
      else if (l.fwd && !blocked(ty, gA, tx, [a, b])) pts = [[sx, py], [gA, py], [gA, ty], [tx, ty]];
      else if (!exitR && a.cl === b.cr) pts = [[sx, py], [gA, py], [gA, ty], [tx, ty]];
      else {
        const gbx = l.side === 'L' ? b.cl : b.cr, gB = gbx + off('v' + gbx, 'to' + l.b.id + l.side);
        let best = hs[0], bs = 1e9; hs.forEach(h => { const s = Math.abs(h - py) + Math.abs(h - ty) + (h === 0 || h === H ? 40 : 0); if (s < bs) { bs = s; best = h; } });
        const hy = best + off('h' + best);
        pts = [[sx, py], [gA, py], [gA, hy], [gB, hy], [gB, ty], [tx, ty]];
      }
      const P = poly(pts); l.d = P.d; l.pts = P.pts;
      l.text = l.m.label || (l.p && l.p.type !== 'condition' && map.actions === 'labels' ? l.p.label : null);
    });
    const placed = [], boxes = [...V.values()];
    L.forEach(l => {
      if (!l.text) return;
      const z = l.pts, segs = [];
      for (let i = 0; i < z.length - 1; i++) segs.push([z[i], z[i + 1], Math.hypot(z[i + 1][0] - z[i][0], z[i + 1][1] - z[i][1])]);
      segs.sort((u, v) => v[2] - u[2]);
      const w = Math.min(l.text.length, 30) * 6.2 + 14;
      const hit = r => placed.some(o => r.x < o.x + o.w + 4 && r.x + r.w + 4 > o.x && r.y < o.y + o.h + 2 && r.y + r.h + 2 > o.y) || boxes.some(c => r.x < c.x + c.w + 2 && r.x + r.w + 2 > c.x && r.y < c.y + c.h + 2 && r.y + r.h + 2 > c.y);
      const overlap = r => [...placed, ...boxes].reduce((t, o) => t + Math.max(0, Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x)) * Math.max(0, Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y)), 0);
      let best = null, bo = 1e9;
      search: for (const [p, q] of segs) for (const f of [.5, .35, .65, .2, .8]) {
        const r = { x: p[0] + (q[0] - p[0]) * f - w / 2, y: p[1] + (q[1] - p[1]) * f - 9, w, h: 18 };
        if (!hit(r)) { best = r; break search; }
        const o = overlap(r); if (o < bo) { bo = o; best = r; }
      }
      placed.push(best); l.box = best;
    });
    // A line routed along the canvas's right or bottom edge, or its label, can reach past the cells: grow to hold it.
    let mx = W, my = H;
    L.forEach(l => { l.pts.forEach(([x, y]) => { mx = Math.max(mx, x + 8); my = Math.max(my, y + 8); }); if (l.box) { mx = Math.max(mx, l.box.x + l.box.w + 4); my = Math.max(my, l.box.y + l.box.h + 4); } });
    return { V, L, lanes, W: Math.ceil(mx), H: Math.ceil(my), LH, hasL };
  }

  // A condition's glyph, in the accent: a tick in a circle (needs), a cylinder (loads), a diamond (when).
  function condGlyph(kind, x, y) {
    if (kind === 'needs') return `<circle class="c-cg" cx="${x + 6}" cy="${y + 10}" r="5.5"/><path class="c-cg" d="M${x + 3.3},${y + 10} l2,2 l3.6,-4"/>`;
    if (kind === 'loads') return `<ellipse class="c-cg" cx="${x + 6}" cy="${y + 5.5}" rx="5.5" ry="2.2"/><path class="c-cg" d="M${x + .5},${y + 5.5} v9 a5.5,2.2 0 0 0 11,0 v-9 M${x + .5},${y + 10} a5.5,2.2 0 0 0 11,0"/>`;
    return `<path class="c-cg" d="M${x + 6},${y + 4} l6,6 l-6,6 l-6,-6z"/>`;
  }
  function drawCard(v, map, links) {
    const c = v.m;
    const reqN = c.reqs.length + allItems(c).reduce((n, x) => n + (x.reqs || []).length, 0);
    let g = '';
    if (c.kind === 'actor') {
      const x = v.cx, y = v.y + 8;
      g = `<rect x="${v.x}" y="${v.y}" width="${v.w}" height="${v.h}" fill="transparent"/><circle class="c-acth" cx="${x}" cy="${y + 8}" r="8"/><path class="c-act" d="M${x},${y + 16} v22 M${x - 13},${y + 24} h26 M${x},${y + 38} l-10,15 M${x},${y + 38} l10,15"/><text class="c-name" x="${x}" y="${y + 72}" text-anchor="middle">${esc(trunc(c.name, 24))}</text>`;
    } else if (c.kind === 'process') {
      g = `<rect class="c-proc" x="${v.x}" y="${v.y}" width="${v.w}" height="${v.h}" rx="12"/>`;
      if (v.rows.length) {
        g += `<text class="c-pname" x="${v.x + 12}" y="${v.y + 22}">${esc(trunc(c.name, reqN ? 18 : 22))}</text><text class="c-pkind" x="${v.x + 12}" y="${v.y + 38}">process</text>`;
        v.rows.forEach(({ it, y }) => {
          const ry = v.rowsTop + y, dot = it.tone === 'success' ? 'c-ok' : it.tone === 'failure' ? 'c-bad' : '';
          g += `<rect class="c-prow" x="${v.x + 6}" y="${ry}" width="${v.w - 12}" height="${ROWH - 4}" rx="5"/>${dot ? `<circle class="${dot}" cx="${v.x + 17}" cy="${ry + 10}" r="4"/>` : ''}<text class="c-prowt" x="${v.x + (dot ? 27 : 14)}" y="${ry + 14}">${esc(trunc(it.label, 22))}</text>`;
        });
      } else g += `<text class="c-pname" x="${v.cx}" y="${v.y + 25}" text-anchor="middle">${esc(trunc(c.name, 22))}</text><text class="c-pkind" x="${v.cx}" y="${v.y + 41}" text-anchor="middle">process</text>`;
      if (reqN) g += `<rect class="c-req" x="${v.x + v.w - 38}" y="${v.y + 10}" width="28" height="15" rx="7.5"/><text class="c-reqt" x="${v.x + v.w - 24}" y="${v.y + 21}" text-anchor="middle">R${reqN}</text>`;
    } else {
      const into = links.filter(l => l.b === c && l.kind !== 'step' && l.kind !== 'deliv').map(l => l.kind);
      const tone = into.length && into.every(k => k === into[0]) ? into[0] : null;
      const stack = c.kind === 'flow' ? `<rect class="c-card" x="${v.x + 6}" y="${v.y + 6}" width="${v.w}" height="${v.h}" rx="10"/><rect class="c-card" x="${v.x + 3}" y="${v.y + 3}" width="${v.w}" height="${v.h}" rx="10"/>` : '';
      const kindText = c.kind === 'flow' ? `map · ${trunc(c.target || '?', 18)}` : c.kind;
      g = `${stack}<rect class="c-card" x="${v.x}" y="${v.y}" width="${v.w}" height="${v.h}" rx="10"/>${sketch(v, tone)}<text class="c-name" x="${v.x + 12}" y="${v.y + 60}">${esc(trunc(c.name, 22))}</text><text class="c-kind" x="${v.x + 12}" y="${v.y + 76}">${esc(kindText)}</text>`;
      if (reqN) g += `<rect class="c-req" x="${v.x + v.w - 40}" y="${v.y + 66}" width="28" height="15" rx="7.5"/><text class="c-reqt" x="${v.x + v.w - 26}" y="${v.y + 77}" text-anchor="middle">R${reqN}</text>`;
      v.rows.forEach(({ it, depth, y, count }) => {
        const ry = v.rowsTop + y, ix = v.x + 10 + depth * 12;
        if (it.type === 'summary') { g += `<text class="c-sum" x="${ix + 2}" y="${ry + 12}">${esc(trunc(it.label, 26))}</text>`; return; }
        if (it.type === 'action') { g += `<rect class="c-row" x="${ix - 4}" y="${ry}" width="${v.x + v.w - 6 - (ix - 4)}" height="${ROWH - 4}" rx="5"/><text class="c-rowt" x="${ix + 4}" y="${ry + 14}">${esc(trunc(it.label, 24 - depth * 2))}</text>`; return; }
        if (it.type === 'condition') { g += `<rect class="c-cond" x="${ix - 4}" y="${ry}" width="${v.x + v.w - 6 - (ix - 4)}" height="${ROWH - 4}" rx="5"/>${condGlyph(it.kind, ix + 1, ry)}<text class="c-condt" x="${ix + 17}" y="${ry + 14}">${esc(trunc(it.label, 22 - depth * 2))}</text>`; return; }
        if (it.type === 'outcome') { const dot = it.tone === 'success' ? 'c-ok' : it.tone === 'failure' ? 'c-bad' : ''; g += `<rect class="c-row" x="${ix - 4}" y="${ry}" width="${v.x + v.w - 6 - (ix - 4)}" height="${ROWH - 4}" rx="5"/>${dot ? `<circle class="${dot}" cx="${ix + 7}" cy="${ry + 10}" r="4"/>` : ''}<text class="c-rowt" x="${ix + (dot ? 17 : 4)}" y="${ry + 14}">${esc(trunc(it.label, 22 - depth * 2))}</text>`; return; }
        const type = it.type === 'field' ? it.fieldType : it.type === 'info' ? it.infoType : null;
        const right = it.type === 'group' ? count : type && type !== 'text' ? type : '';
        const room = Math.floor((v.w - 30 - depth * 12 - (right ? right.length * 5.6 + 8 : 0) - (it.required ? 10 : 0)) / 6.7);
        g += glyph(it, ix, ry) + `<text class="${it.items ? 'c-listt' : 'c-cont'}" x="${ix + 17}" y="${ry + 13}">${esc(trunc(it.label, room))}${it.required ? ' *' : ''}</text>`;
        if (right) g += `<text class="c-type" x="${v.x + v.w - 10}" y="${ry + 13}" text-anchor="end">${esc(right)}</text>`;
      });
    }
    if (c.kind !== 'actor') v.rows.forEach(({ it, y, h }) => {
      if (!isPort(it)) return;
      const ls = links.filter(l => l.p === it), cy = v.rowsTop + y + h / 2 - 2;
      if (ls.some(l => l.vb.col >= v.col)) g += `<circle class="c-port" cx="${v.x + v.w}" cy="${cy}" r="3.5"/>`;
      if (ls.some(l => l.vb.col < v.col)) g += `<circle class="c-port" cx="${v.x}" cy="${cy}" r="3.5"/>`;
    });
    const badge = (text, x) => { const w = Math.round(text.length * 5.6 + 14); return `<rect class="c-req" x="${x}" y="${v.y - 8}" width="${w}" height="15" rx="7.5"/><text class="c-reqt" x="${x + w / 2}" y="${v.y + 3}" text-anchor="middle">${esc(text)}</text>`; };
    if (c.kind !== 'actor') { let bx = v.x + 10; if (c.entry) { g += badge('entry', bx); bx += 50; } if (c.exit) g += badge('exit · ' + trunc(c.exit, 16), bx); }
    return `<g class="n" data-n="${esc(c.id)}" tabindex="0" role="button" aria-label="${esc(c.name)}"><title>${esc(c.name)}</title>${g}</g>`;
  }

  // Where everything sits on the canvas render() draws, in its pixels, for an editor that draws its handles over it
  // and turns a point into a cell. Plain data: nothing in it refers back to the map.
  function geometry(map) {
    const R = resolve(map), Y = layout(map, R);
    const CW = map.actions === 'labels' ? 310 : map.links.some(l => l.label) ? 290 : 248;
    const CH = Y.lanes.length ? Y.lanes[0].h / Y.lanes[0].rows : 0;
    const cards = {};
    Y.V.forEach(v => {
      const ports = {};
      if (v.m.kind !== 'actor') v.rows.forEach(({ it, y, h }) => { if (isPort(it)) ports[it.id] = { y: v.rowsTop + y + h / 2 - 2, left: v.x, right: v.x + v.w }; });
      // where the card's own links (from no action, outcome or condition) leave it: to a later column, to the same
      // column, and to an earlier one
      const edge = { forward: { x: v.x + v.w, y: v.headY - 8 }, same: { x: v.x + v.w, y: v.headY + 10 }, back: { x: v.x, y: v.headY + 10 } };
      cards[v.m.id] = { x: v.x, y: v.y, w: v.w, h: v.h, column: v.col, row: v.row, lane: v.m.lane || null, placed: v.auto, ports, edge };
    });
    return {
      width: Y.W, height: Y.H, laneHeader: Y.LH, column: CW, row: CH,
      lanes: Y.lanes.map(L => ({ id: L.id, name: L.name, top: L.top, height: L.h, rows: L.rows })),
      cards,
      links: Y.L.map(l => ({ from: l.a.id, port: l.m.port || null, to: l.b.id, arrow: l.m.arrow, points: l.pts.map(p => [p[0], p[1]]), label: l.box ? { x: l.box.x, y: l.box.y, w: l.box.w, h: l.box.h } : null }))
    };
  }

  let counter = 0;
  function render(map, options = {}) {
    const R = resolve(map), Y = layout(map, R), uid = options.id || 'im' + (++counter);
    const scope = '#' + uid;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" id="${uid}" class="imap-svg" viewBox="0 0 ${Y.W} ${Y.H}" width="${Y.W}" height="${Y.H}" role="img" aria-label="${esc(map.name)}, interaction map">`;
    s += `<title>${esc(map.name)}</title><style>${css(options.theme || 'light', scope)}</style>`;
    s += `<defs>${['step', 'deliv', 'success', 'failure'].map(k => `<marker id="${uid}-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="mk-${k}" d="M0,0 L10,5 L0,10z"/></marker>`).join('')}</defs>`;
    s += `<rect class="bg" width="${Y.W}" height="${Y.H}"/>`;
    if (Y.hasL) {
      Y.lanes.forEach((L, i) => { s += `<rect class="${i % 2 ? 'lane-b' : 'lane-a'}" x="0" y="${L.top}" width="${Y.W}" height="${i === Y.lanes.length - 1 ? Y.H - L.top : L.h}"/><text class="lane-t" x="14" y="${L.top + 30}">${esc(trunc(L.name, 15))}</text>`; });
      s += `<path class="lane-l" d="${Y.lanes.slice(1).map(L => `M0,${L.top} H${Y.W}`).join(' ')} M${Y.LH},0 V${Y.H}"/>`;
    }
    const attrs = l => `class="l ${l.kind}" data-from="${esc(l.a.id)}" data-to="${esc(l.b.id)}"`;
    s += Y.L.map(l => `<g ${attrs(l)}><path class="ln" d="${l.d}" marker-end="url(#${uid}-${l.kind})"/></g>`).join('');
    Y.V.forEach(v => { s += drawCard(v, map, Y.L); });
    s += Y.L.filter(l => l.box).map(l => `<g ${attrs(l)}><rect x="${l.box.x}" y="${l.box.y}" width="${l.box.w}" height="18" rx="9"/><text x="${l.box.x + l.box.w / 2}" y="${l.box.y + 13}" text-anchor="middle">${esc(trunc(l.text, 30))}</text></g>`).join('');
    return s + '</svg>';
  }

  /* ------------------------------------------------------------------ interactive canvas */

  const PAGE_CSS = `
.imap{display:grid;gap:12px;color:var(--imap-ink,#1B2533);font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
.imap .imap-canvas{border:1px solid #DBE1EA;border-radius:10px;overflow:auto;background:#F7F8FA}
.imap .imap-canvas svg{display:block;width:100%;height:auto}
.imap .n{cursor:pointer;outline:none}.imap .n:focus-visible .c-card,.imap .n:focus-visible .c-proc{stroke:#2F6FB0;stroke-width:2.4}
.imap .n,.imap .l{transition:opacity .15s}
.imap svg.focus .n,.imap svg.focus .l{opacity:.22}.imap svg.focus .hl{opacity:1}
.imap .n.on .c-card,.imap .n.on .c-proc{stroke:#2F6FB0;stroke-width:2.4}
.imap .imap-below{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
@media(min-width:900px){.imap .imap-below{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}}
.imap .imap-det,.imap .imap-chk{background:#EFF2F6;border-radius:10px;padding:12px 14px}
.imap h3{margin:0 0 6px;font-size:13px;font-weight:600;color:#6E7A8C}.imap h4{margin:0;font-size:16px}
.imap .k{color:#6E7A8C;font-size:12.5px}.imap p{margin:4px 0;color:#4A5668}
.imap ol,.imap ul{margin:4px 0;padding-left:20px;color:#4A5668}.imap .part{margin-top:6px}
.imap .addr{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-size:12px;color:#6E7A8C}
.imap .err{color:#C0392B}.imap .ok{color:#2F7D5B}
@media(prefers-color-scheme:dark){.imap{--imap-ink:#E8EDF4}.imap .imap-canvas{border-color:#2E3A4A;background:#11161E}.imap .imap-det,.imap .imap-chk{background:#151C25}.imap p,.imap ol,.imap ul{color:#B5BFCD}.imap h3,.imap .k,.imap .addr{color:#8794A6}}
@media(prefers-reduced-motion:reduce){.imap .n,.imap .l{transition:none}}`;

  function details(map, R, id, opts = {}) {
    const c = R.byId[id];
    if (!c) return '<h3>Details</h3><p class="k">Choose a card to see its details.</p>';
    const out = R.links.filter(l => l.a === c), inn = R.links.filter(l => l.b === c);
    const via = l => l.m.label || (l.p && l.p.label) || '';
    const reqs = r => r && r.length ? `<ol>${r.map(x => `<li>${x.id ? `<b>${esc(x.id)}</b> ` : ''}${esc(x.text)}</li>`).join('')}</ol>` : '';
    const name = { action: 'Action', outcome: 'Outcome', field: 'Field', info: 'Info', list: 'List', group: 'Group', needs: 'Needs', loads: 'Loads', when: 'When' };
    const conds = c.items.filter(x => x.type === 'condition');
    const goes = x => { const l = out.find(k => k.p === x); return l ? ` → ${esc(l.b.name)}` : ' <span class="k">(no link)</span>'; };
    const condList = conds.length ? `<div class="part"><b>Conditions</b> <span class="k">checked in this order before it shows</span><ul>${conds.map(x => `<li>${name[x.kind]}: ${esc(x.label)}${goes(x)} <span class="addr">.${esc(x.id)}</span>${reqs(x.reqs)}</li>`).join('')}</ul></div>` : '';
    const notes = x => { const n = []; const t = x.fieldType || x.infoType || (x.type === 'list' ? x.form : null); if (t && t !== 'text') n.push(t); if (x.required) n.push('required'); if (x.key) n.push('key'); if (x.tone) n.push(x.tone); return n.length ? ` <span class="k">(${n.map(esc).join(', ')})</span>` : ''; };
    const item = x => `<div class="part"><b>${name[x.type]}: ${esc(x.label)}</b>${notes(x)} <span class="addr">.${esc(x.id)}</span>${reqs(x.reqs)}${x.items && x.items.length ? `<ul>${x.items.map(k => `<li>${name[k.type]}: ${esc(k.label)}${notes(k)} <span class="addr">.${esc(k.id)}</span>${reqs(k.reqs)}</li>`).join('')}</ul>` : ''}${x.empty ? `<p>When empty: ${esc(x.empty)}</p>` : ''}</div>`;
    const lane = c.lane ? ' · ' + esc((map.lanes.find(l => l.id === c.lane) || {}).name || c.lane) : '';
    const refs = (label, list) => list && list.length ? `<div class="part"><b>${label}</b> ${list.map(esc).join(', ')}</div>` : '';
    const href = c.kind === 'flow' && opts.mapLink ? opts.mapLink(flowTarget(c.target), c.target) : null;
    const flow = c.kind === 'flow' ? `<div class="part"><b>Stands for the map</b> ${href ? `<a href="${esc(href)}">${esc(c.target)} ↗</a>` : esc(c.target || '')}</div>` : '';
    const ends = [c.entry ? 'starts the map (entry)' : '', c.exit ? `ends the map (exit <span class="addr">${esc(c.exit)}</span>)` : ''].filter(Boolean);
    return `<h3>Details</h3><h4>${esc(c.name)}</h4><div class="k">${c.kind === 'process' || c.kind === 'actor' ? c.kind : c.kind === 'flow' ? 'flow (another map)' : 'UI element · ' + c.kind}${lane} · <span class="addr">${esc(map.map)}/${esc(c.id)}</span></div>
      ${c.desc ? `<p>${esc(c.desc)}</p>` : ''}${flow}${ends.length ? `<p class="k">This card ${ends.join(' and ')}.</p>` : ''}${c.reqs.length ? `<div class="part"><b>Requirements</b>${reqs(c.reqs)}</div>` : ''}
      ${condList}${c.items.filter(x => x.type !== 'condition').map(item).join('')}${refs('Refs', c.refs)}${refs('Mockups', c.mockups)}${refs('Source', c.source ? [c.source] : [])}
      ${out.length ? `<div class="part"><b>Leads to</b><ul>${out.map(l => `<li>${esc(l.b.name)}${via(l) ? ` <span class="k">(${esc(via(l))})</span>` : ''}${l.m.arrow === 'delivery' ? ' <span class="k">delivered</span>' : ''}</li>`).join('')}</ul></div>` : ''}
      ${inn.length ? `<div class="part"><b>Reached from</b><ul>${inn.map(l => `<li>${esc(l.a.name)}${via(l) ? ` <span class="k">(${esc(via(l))})</span>` : ''}</li>`).join('')}</ul></div>` : ''}`;
  }

  function mount(el, input, options = {}) {
    const doc = el.ownerDocument;
    if (!doc.getElementById('imap-css')) { const st = doc.createElement('style'); st.id = 'imap-css'; st.textContent = PAGE_CSS; doc.head.appendChild(st); }
    el.classList.add('imap');
    let parsed = typeof input === 'string' ? parse(input) : { map: input, errors: [], warnings: [] };
    const state = { selected: null };
    const draw = () => {
      const map = parsed.map;
      let R = null, svg = '', errs = [...parsed.errors, ...((options.more && options.more.errors) || [])], warns = [...parsed.warnings, ...((options.more && options.more.warnings) || [])];
      if (map) { try { R = resolve(map); errs.push(...R.errors); warns.push(...R.warnings); svg = render(map, { theme: options.theme || 'auto', id: options.id }); } catch (e) { errs.push('Could not draw: ' + e.message); } }
      const chk = options.checks === false ? '' : `<div class="imap-chk"><h3>Checks</h3>${errs.length + warns.length ? `<ul>${errs.map(x => `<li class="err">${esc(x)}</li>`).join('')}${warns.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<div class="ok">No problems found.</div>'}</div>`;
      el.innerHTML = `<div class="imap-canvas">${svg}</div><div class="imap-below"><div class="imap-det"></div>${chk}</div>`;
      const s = el.querySelector('svg');
      if (s) s.style.minWidth = Math.round(+s.getAttribute('width') * .78) + 'px';
      const select = id => {
        state.selected = id;
        if (s) {
          s.classList.toggle('focus', !!id);
          s.querySelectorAll('.n').forEach(g => { const on = g.dataset.n === id; g.classList.toggle('on', on); g.classList.toggle('hl', on); });
          s.querySelectorAll('.l').forEach(g => { const on = !!id && (g.dataset.from === id || g.dataset.to === id); g.classList.toggle('hl', on); if (on) s.querySelectorAll(`.n[data-n="${g.dataset.from}"],.n[data-n="${g.dataset.to}"]`).forEach(x => x.classList.add('hl')); });
        }
        el.querySelector('.imap-det').innerHTML = map && R ? details(map, R, id, options) : '<h3>Details</h3>';
        if (options.onSelect) options.onSelect(id);
      };
      if (s) {
        s.addEventListener('click', e => { const n = e.target.closest('.n'); select(n && state.selected !== n.dataset.n ? n.dataset.n : null); });
        s.addEventListener('keydown', e => { const n = e.target.closest('.n'); if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(state.selected === n.dataset.n ? null : n.dataset.n); } if (e.key === 'Escape') select(null); });
      }
      select(map && R && R.byId[state.selected] ? state.selected : null);
    };
    draw();
    return {
      update(next) { parsed = typeof next === 'string' ? parse(next) : { map: next, errors: [], warnings: [] }; draw(); },
      select(id) { const n = el.querySelector(`.n[data-n="${id}"]`); if (n) n.dispatchEvent(new MouseEvent('click', { bubbles: true })); },
      get map() { return parsed.map; }
    };
  }

  /* ------------------------------------------------------------------ Markdown */

  // A fence that is never closed runs to the end of the file, as in CommonMark.
  function blocks(markdown) {
    const out = [], lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^([ \t]*)(`{3,}|~{3,})[ \t]*interaction-map[ \t]*$/);
      if (!m) continue;
      const body = []; let j = i + 1;
      while (j < lines.length && !new RegExp(`^[ \\t]*${m[2][0]}{${m[2].length},}[ \\t]*$`).test(lines[j])) { body.push(lines[j].startsWith(m[1]) ? lines[j].slice(m[1].length) : lines[j]); j++; }
      out.push(body.join('\n')); i = j;
    }
    return out;
  }

  return { VERSION, parse, toText, check, checkFlows, flowTarget, render, geometry, mount, blocks, KINDS, FIELD_TYPES, INFO_TYPES, LIST_FORMS };
});
