// Small DOM helpers. Text is always inserted as text, never as markup.
export const $ = id => document.getElementById(id);
function make(node, props, kids) {
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false));
  return node;
}
export const h = (tag, props, ...kids) => make(document.createElement(tag), props, kids);
export const s = (tag, props, ...kids) => make(document.createElementNS('http://www.w3.org/2000/svg', tag), props, kids);
export const number = n => n.toLocaleString('en-US');

const opened = new Set();
const note = d => d.open ? opened.add(d.id) : opened.delete(d.id);

// Redraw a region without losing keyboard focus, caret or open <details>.
export function redraw(target, ...kids) {
  const a = document.activeElement, id = target.contains(a) && a.id, caret = id && a.selectionStart;
  target.querySelectorAll('details[id]').forEach(note);   // remember open panels, even across steps
  target.replaceChildren(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false));
  for (const d of target.querySelectorAll('details[id]')) d.open = opened.has(d.id);
  const next = id && $(id);
  if (next) { next.focus({preventScroll: true}); if (typeof caret === 'number') try { next.setSelectionRange(caret, caret); } catch { /* not a text field */ } }
}
export const hashes = rows => h('dl', {class: 'hash'}, rows.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));

// Small pictures for the step strip. They show returned results only.
const C = '#e6a66a', OFF = '#33465f';
export const dots = (cols, rows, on, color = () => C) => { const u = rows > 3 ? 5.2 : rows === 3 ? 8.8 : 9, r = u * .78; return s('svg', {viewBox: `0 0 ${cols * u} 26`}, Array.from({length: cols * rows}, (_, i) => s('rect', {x: i % cols * u, y: (26 - rows * u) / 2 + (i / cols | 0) * u, width: r, height: r, rx: 1.2, fill: on(i) ? color(i) : OFF}))); };
export const ticks = (cols, rows, done) => s('svg', {viewBox: `0 0 ${cols * 2.6} 26`}, s('path', {d: Array.from({length: rows}, (_, y) => `M0 ${y * 2.6 + 1}H${cols * 2.6}`).join(''), 'stroke-width': 1.7, 'stroke-dasharray': '1.7 .9', stroke: done ? C : OFF}));
export const trail = n => { const k = Math.min(n, 5); return s('svg', {viewBox: `0 0 ${10 + Math.max(k - 1, 0) * 20} 26`}, s('path', {d: `M5 13H${k > 1 ? 5 + (k - 1) * 20 : 5}`, stroke: '#647a99'}), Array.from({length: Math.max(k, 1)}, (_, i) => s('circle', {cx: 5 + i * 20, cy: 13, r: 4.2, fill: !n ? OFF : i === k - 1 ? C : '#647a99'}))); };
