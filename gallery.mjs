import {$, h, redraw, s} from './dom.mjs';
import {templates, upcoming, claims, identity, modelRepositoriesPublic} from './templates.mjs';
// Recordings and posters load only when their section is close to the screen.
const near = (el, then) => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); then(); } }, {rootMargin: '500px'}); o.observe(el); };

const panels = {
  facts(t) {
    const f = t.facts;
    return {left: h('div', {class: 'logic fact-panel'},
      h('p', {class: 'soft small'}, f.eyebrow),
      h('p', {class: 'fact-number'}, f.number),
      h('p', {class: 'soft'}, f.label),
      h('dl', {class: 'fact-list'}, f.rows.map(([k,v]) => h('div', {}, h('dt', {},k),h('dd', {},v))))), extra: []};
  },
  logic() {
    const file = 'evidence/logic/recorded-outputs.json', root = h('div', {class: 'logic'}), side = h('div', {class: 'extra'});
    near(root, async () => {
      let d; try { const r = await fetch(file); if (!r.ok) throw 0; d = await r.json(); } catch { root.append(h('p', {class: 'error'}, 'The recording did not load. ', h('a', {href: file}, 'Open the file'))); return; }
      let rel = 'eq';
      const draw = () => {
        const o = d.outputs.find(x => x.relation === rel && x.s === 1 && x.p === 9), pick = (k, t) => h('label', {}, h('input', {type: 'radio', name: 'rel', id: 'rel-' + k, checked: rel === k, onchange: () => { rel = k; draw(); }}), h('span', {}, t));
        redraw(root, h('p', {class: 'soft'}, 'Find x and y from 0 to 3'), h('p', {class: 'formula'}, 'x + y = 1', h('br'), 'x × y ', h('em', {}, rel === 'eq' ? '=' : '≤'), ' 9'),
          h('div', {class: 'switch', role: 'radiogroup', 'aria-label': 'Multiplication rule'}, pick('eq', 'Equals'), pick('le', 'At most')),
          h('div', {role: 'status'}, h('p', {class: 'verdict ' + o.status.toLowerCase()}, o.status), h('p', {class: 'soft'}, (o.status === 'SAT' ? `The model found x = ${o.x}, y = ${o.y}.` : 'The model reports that nothing fits.') + ' Recorded output.')));
      };
      draw();
      const names = {source: 'Source contract', frames: 'Frame machine', weight_tables: 'Weight tables', numerical_certificate: 'Numerical certificate'};
      side.append(h('ul', {class: 'lines'}, Object.entries(names).map(([k, t]) => h('li', {class: d.proof[k] === 'accepted' && 'ok'}, t, h('span', {class: d.proof[k] === 'accepted' ? null : 'error'}, d.proof[k] === 'accepted' ? 'Accepted' : 'Refused')))),
        h('details', {}, h('summary', {}, 'How far the proof reaches'), h('p', {class: 'small'}, `Lean accepted the chain down to the weight tables for the ≤ model, with ideal arithmetic. The last step, real rounding, was refused. ${d.proof.refusal} The recorded answers were correct, but that step is tested, not proved.`)));
    });
    return {left: root, extra: [h('p', {class: 'small'}, 'The language is deliberately small: one sum and one product of two variables. It is not general SMT-LIB.'), side]};
  },
  sudoku(t) {
    const bar = (name, solved, no, note) => h('div', {}, h('dt', {}, name, h('b', {}, solved + no)), h('dd', {}, s('svg', {viewBox: '0 0 100 10', preserveAspectRatio: 'none', role: 'img', 'aria-label': `${solved} solved, ${no} recognized as impossible`}, s('rect', {class: 's', width: solved, height: 10}), s('rect', {class: 'u', x: solved, width: no, height: 10})), h('p', {}, note)));
    return {left: h('div', {}, h('dl', {class: 'bars'},
      bar('Original model, best tested prompt', 0, 50, 'It said “unsolvable” every time, so it solved none of the 50 solvable puzzles.'),
      bar('Original model, same typed input', 0, 0, 'Exactly the same input tokens as the compiled model.'),
      bar('Compiled model', 50, 50, 'Every solvable puzzle solved, every impossible one recognized.')),
      h('p', {class: 'key'}, h('span', {}, 'Solved'), h('span', {class: 'k2'}, 'Recognized as impossible'))),
      extra: [h('p', {class: 'small'}, 'Scores out of 100. The prompt was the best of three, picked on 12 separate puzzles. Compiling made the model about 29% larger and used no training. Ordinary Sudoku code is much faster.')]};
  }
};
function video(t) {
  const v = h('video', {controls: true, preload: 'none', playsinline: true, src: t.video.src, 'aria-label': `${t.title}. ${t.video.label}`}, t.video.captions && h('track', {kind: 'captions', srclang: 'en', label: 'English', src: t.video.captions}));
  near(v, () => { v.poster = t.video.poster; });
  const box = h('div', {}, v);
  v.addEventListener('error', () => box.append(h('p', {class: 'error'}, 'This video did not play. ', h('a', {href: t.video.src}, 'Open the file'))), {once: true});
  return {left: box, extra: []};
}
$('gallery').append(...templates.map(t => {
  const {left, extra} = t.panel ? panels[t.panel](t) : video(t);
  return h('article', {class: 'tpl', id: t.id, 'aria-labelledby': t.id + '-t'}, left, h('div', {class: 'side'},
    h('h3', {id: t.id + '-t'}, t.title.split(/(Tic-Tac-Toe:?)/).map(x => /^Tic/.test(x) ? h('span', {class: 'nb'}, x) : x)), h('p', {}, t.summary),
    t.stats && h('dl', {class: 'stats'}, t.stats.map(([n, x]) => h('div', {}, h('dt', {}, n), h('dd', {}, x)))),
    t.note && h('p', {class: 'small'}, t.note), extra, (t.liveAction || t.action) && h('div', {class:'row'}, t.liveAction && h('a', {class:'button primary', href:t.liveAction.href}, t.liveAction.text), t.action && h('a', {class: t.liveAction?'button quiet':'button primary', href:'#workbench', 'data-family':t.action.family}, t.action.text)),
    t.modelRepo && (modelRepositoriesPublic ? h('p', {}, h('a', {class: 'button quiet', href: t.modelRepo}, 'Model and reproducibility files')) : h('p', {class: 'small'}, 'Model repository release pending. Evidence files are available below.')),
    h('details', {}, h('summary', {}, 'Evidence files'), h('div', {class: 'files'}, t.links.map(([n, u]) => h('a', {href: u}, n))))));
}));
if (upcoming.length) $('upcoming').append('In preparation: ', h('b', {}, upcoming.join(', '))); else $('upcoming').hidden = true;
$('claims').append(...claims.map(([c, e, n]) => h('details', {class: 'claim'}, h('summary', {}, c), h('dl', {}, h('div', {}, h('dt', {}, 'Evidence'), h('dd', {}, e)), h('div', {}, h('dt', {}, 'Not covered'), h('dd', {}, n))))));
$('identity').append(...identity.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
