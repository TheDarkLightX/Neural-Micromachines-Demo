// Draws whichever contract family is selected: the contract, the model, the five steps, and one detail pane.
import {$, h, redraw} from './dom.mjs';
import {createPattern} from './family-pattern.mjs';

const STEPS = ['Specify', 'Synthesize', 'Verify', 'Execute', 'Undo'], NAMES = {pattern: 'Pattern rule', game: 'Tic-Tac-Toe'};
const families = {}, step = {pattern: 1, game: 1}; let current, local = null, queued = false, said;
const say = text => { clearTimeout(said); $('wb-live').textContent = ''; said = setTimeout(() => { $('wb-live').textContent = text; }, 60); };

// Many changes in one tick become one redraw.
const update = id => { if (id === current && !queued) { queued = true; queueMicrotask(draw); } };
function draw() {
  queued = false; const f = families[current]; if (!f) return;
  const [cls, text] = f.mode(); $('wb-mode').className = 'mode ' + cls; $('wb-mode').textContent = text;
  redraw($('contract'), f.contract()); redraw($('model'), f.model());
  redraw($('rail'), f.rail().map(([cls, value, pic], i) => { pic.setAttribute('aria-hidden', 'true'); const on = step[current] === i + 1;
    return h('button', {id: 'step' + (i + 1), type: 'button', role: 'tab', class: cls || null, 'aria-selected': String(on), 'aria-controls': 'detail', tabindex: on ? 0 : -1, onclick: () => { step[current] = i + 1; update(current); }}, pic, h('span', {}, STEPS[i]), h('i', {}, value)); }));
  $('detail').setAttribute('aria-labelledby', 'step' + step[current]);
  redraw($('detail'), f.detail(step[current]));
}
$('rail').addEventListener('keydown', e => {
  const move = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (!move) return;
  step[current] = (step[current] - 1 + move + 5) % 5 + 1; e.preventDefault(); draw(); $('step' + step[current]).focus();
});
async function select(id) {
  current = id; const go = k => { step[id] = k; }, hooks = [() => update(id), say, go];
  $('family-' + id).checked = true;
  if (!families[id]) families[id] = id === 'pattern' ? createPattern(...hooks) : (await import('./family-game.mjs')).createGame(...hooks, local);
  update(id);
}
// Only the local launcher uses this address. Public visitors never wait for a probe.
if (location.hostname === '127.0.0.1') local = await (await import('./family-game.mjs')).findLocal();
const first = local ? 'game' : 'pattern';
$('wb-family').append(...Object.entries(NAMES).map(([id, name]) => h('label', {}, h('input', {type: 'radio', name: 'family', id: 'family-' + id, checked: id === first, onchange: () => select(id)}), h('span', {}, name))));
select(first);
document.addEventListener('click', e => { const a = e.target.closest('[data-family]'); if (a) select(a.dataset.family); });
