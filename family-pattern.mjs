// Contract family that compiles, checks and runs in this browser, using the published runtime.
import {h, s, hashes, ticks, dots, trail} from './dom.mjs';

const CHECKPOINT = '80521b40281d6ce74e35c9282c22539e75aa0ac8578892b2a59955ef78d55da1';
const PRESETS = [['Conway’s Life', 'B3/S23'], ['HighLife', 'B36/S23'], ['Seeds', 'B2/S'], ['Day and Night', 'B3678/S34678']];
const BOARDS = {'Six neighbors': '0000001110010100100000000', Glider: '0100000100111000000000000', Blinker: '0000000000011100000000000', Empty: '0'.repeat(25)};

const list = d => d.length < 2 ? d.join('') : d.slice(0, -1).join(', ') + ' or ' + d.at(-1);
const digits = text => { const m = /^\s*B([0-8]*)\/S([0-8]*)\s*$/i.exec(text); return m && [new Set(m[1]), new Set(m[2])]; };
function inWords(text) {
  const d = digits(text); if (!d) return null;
  const [b, k] = d.map(x => [...x].sort()), live = x => `${list(x)} live ${x.length === 1 && x[0] === '1' ? 'neighbor' : 'neighbors'}`;
  return (b.length ? `An empty cell switches on with ${live(b)}.` : 'An empty cell never switches on.') + ' ' +
         (k.length ? `A live cell stays on with ${live(k)}.` : 'A live cell always switches off.');
}

export function createPattern(update, say, go) {
  let text = 'B3/S23', error = '', versions = [], log = [], phase = '', model = 'none', progress = null, modelNote = '';
  let board = BOARDS['Six neighbors'], runs = [], compare = false, runError = '', runNote = '';
  let worker = null, pending = null, serial = 0;
  const active = () => versions.at(-1);
  const busy = () => !!pending;
  const edited = () => { const a = active(); if (!a) return true; const x = digits(text), y = digits(a.rule); return !x || [0, 1].some(i => [...x[i]].sort().join() !== [...y[i]].sort().join()); };

  function call(kind, args = {}, onEvent = () => {}) {
    if (pending) return Promise.reject(Error('Another step is still running.'));
    return new Promise((resolve, reject) => {
      if (!worker) {
        worker = new Worker(new URL('./workbench-worker.mjs', import.meta.url), {type: 'module'});
        worker.onmessage = ({data}) => {
          if (!pending || pending.id !== data.id) return;
          if (data.kind === 'done' || data.kind === 'error') { const p = pending; pending = null; data.kind === 'done' ? p.resolve(data.result) : p.reject(Error(data.message)); }
          else pending.onEvent(data);
        };
        worker.onerror = e => { e.preventDefault(); const p = pending; stop(); p?.reject(Error(e.message || 'The browser could not start the compiler.')); };
      }
      pending = {id: ++serial, resolve, reject, onEvent};
      worker.postMessage({id: serial, kind, ...args});
    });
  }
  function stop() { worker?.terminate(); worker = null; pending = null; model = 'none'; progress = null; }

  async function compile(rule, undo) {
    if (busy()) return;
    const before = active(); error = ''; phase = 'compile'; go(2); update();
    try {
      const r = await call('compile', {rule});
      if (undo) {
        const target = versions.at(-2), same = r.sha256 === target.sha256;
        if (!same) throw Error('The restored weights differ from the earlier version.');
        versions.pop(); log.push({title: `Undid ${before.rule}`, rule: r.rule, sha256: r.sha256, note: 'The weight hash matches the earlier version exactly.'});
      } else if (before && r.sha256 === before.sha256) log.push({title: 'Compiled again', rule: r.rule, sha256: r.sha256, note: 'Same contract, same weights.'});
      else { versions.push(r); log.push({title: before ? 'Edited and compiled' : 'Compiled', rule: r.rule, sha256: r.sha256}); }
      text = r.rule; runError = ''; go(undo ? 5 : 3);
      say(`${r.rule} compiled. ${r.checked} of 512 cases match the contract.`);
    } catch (e) {
      error = e.message + (before ? ` The running model still follows ${before.rule}.` : ' Nothing was compiled.');
      if (!worker && before) { versions = []; log.push({title: 'Compiler stopped', rule: before.rule, sha256: before.sha256, note: 'Compile again to continue.'}); }
      say('Refused. ' + error);
    }
    phase = ''; update();
  }
  async function load() {
    if (busy()) return;
    model = 'loading'; modelNote = 'Starting the download'; runError = ''; go(4); update();
    try {
      await call('load', {}, d => {
        if (d.kind === 'download') { progress = d.total ? d.got / d.total : null; modelNote = `Downloaded ${Math.round(d.got / 1048576)}${d.total ? ' of ' + Math.round(d.total / 1048576) : ''} MiB.`; }
        else { progress = null; modelNote = d.text; }
        update();
      });
      model = 'ready'; modelNote = ''; say('The model is loaded and its hash matches.');
    } catch (e) {
      const last = active(); stop(); versions = last ? [last] : [];
      runError = `The model did not load: ${e.message} No output was made up.`; say(runError);
      if (last) { const keep = text; await compile(last.rule); text = keep; }
    }
    update();
  }
  function cancel() { const last = active(), p = pending; stop(); p?.reject(Error('You canceled the download.')); if (!last) update(); }
  async function run() {
    if (busy() || model !== 'ready' || !active()) return;
    const input = board, v = active(); runError = ''; runNote = 'The model is writing cell 1 of 25.'; phase = 'run'; go(4); update();
    try {
      const r = await call('run', {board: input, compare}, d => { runNote = `The model is writing cell ${d.n} of 25.`; update(); });
      runs.push({input, rule: v.rule, sha256: v.sha256, ...r});
      say(`The model wrote 25 cells under ${v.rule}.`);
    } catch (e) { runError = 'Run refused: ' + e.message; say(runError); }
    phase = ''; runNote = ''; update();
  }
  const lastRun = () => { const a = active(); return a && runs.findLast(r => r.sha256 === a.sha256 && r.input === board); };
  const otherRun = () => { const a = active(); return a && runs.findLast(r => r.sha256 !== a.sha256 && r.input === board); };
  const grid = (b, edit, other) => h('div', {class: 'life', role: edit ? 'group' : 'img', 'aria-label': edit ? 'Starting board' : b ? 'Model output: ' + b.match(/.{5}/g).join(' ') : 'No model output yet'}, [...(b || '?'.repeat(25))].map((c, i) =>
    edit ? h('button', {id: 'cell' + i, type: 'button', class: c === '1' && 'on', 'aria-pressed': String(c === '1'), 'aria-label': `Row ${1 + (i / 5 | 0)}, column ${1 + i % 5}`, disabled: busy(), onclick: () => { board = b.slice(0, i) + (c === '1' ? '0' : '1') + b.slice(i + 1); update(); }})
         : h('div', {class: [c === '1' ? 'on' : c === '0' ? '' : 'wait', other && other[i] !== c ? 'diff' : ''].join(' ').trim() || null})));
  const choose = r => { text = r; error = ''; go(1); update(); };

  return {
    mode: () => ['', 'Live in this browser'],
    contract() {
      const d = digits(text) || [new Set(), new Set()];
      const punch = (i, legend) => h('fieldset', {}, h('legend', {}, legend), h('div', {class: 'punch'}, [...'012345678'].map(n =>
        h('button', {id: `p${i}${n}`, type: 'button', 'aria-pressed': String(d[i].has(n)), disabled: busy(), onclick: () => {
          const k = d.map(x => new Set(x)); k[i].has(n) ? k[i].delete(n) : k[i].add(n); choose(`B${[...k[0]].sort().join('')}/S${[...k[1]].sort().join('')}`);
        }}, n))));
      return [
        h('h3', {}, 'When should a cell be on?'),
        punch(0, 'An empty cell turns on with this many live neighbors'), punch(1, 'A live cell stays on with this many'),
        h('div', {class: 'row'}, PRESETS.map(([n, r], i) => h('button', {id: 'ex' + i, type: 'button', disabled: busy(), onclick: () => choose(r)}, n))),
        h('div', {class: 'row end'}, h('button', {id: 'compile', type: 'button', class: 'primary', disabled: busy() || (active() && !edited()), onclick: () => compile(text)}, phase === 'compile' ? 'Compiling' : active() && !edited() ? 'Compiled' : 'Compile'),
          versions.length > 1 && h('button', {id: 'undo', type: 'button', class: 'quiet', disabled: busy(), onclick: () => compile(versions.at(-2).rule, true)}, 'Undo'))];
    },
    model() {
      const a = active(), last = lastRun(), other = otherRun();
      const fig = (title, el) => h('figure', {}, h('figcaption', {}, title), el);
      return [
        h('h3', {}, 'The model writes the next board'),
        h('div', {class: 'boards'}, fig('Board now', grid(board, true)),
          s('svg', {viewBox: '0 0 20 12', 'aria-hidden': 'true'}, s('path', {d: 'M1 6h17m-5-5 5 5-5 5'})),
          fig(last ? `Output, ${last.rule}` : 'Output', grid(last?.compiled.board, false, last && other ? other.compiled.board : null))),
        model === 'loading' && h('progress', {max: 1, ...(progress === null ? {} : {value: progress}), 'aria-label': 'Model download'}),
        h('div', {class: 'row end'},
          model === 'ready' ? h('button', {id: 'run', type: 'button', class: 'primary', disabled: busy() || !a, onclick: run}, phase === 'run' ? 'Running' : 'Run the model')
            : model === 'loading' ? h('button', {id: 'cancel', type: 'button', class: 'quiet', onclick: cancel}, 'Cancel')
            : h('button', {id: 'load', type: 'button', class: a ? 'primary' : 'quiet', disabled: busy(), onclick: load}, 'Load the model'),
          runError ? h('p', {class: 'error small'}, runError, ' ', h('a', {href: 'life-replay.html'}, 'See a recorded run'))
            : h('p', {class: 'soft small'}, model === 'loading' ? modelNote : phase === 'run' ? runNote : model === 'ready' ? (a ? last && other ? 'Outlined cells changed with the contract' : '' : 'Compile first') : '257 MiB from Hugging Face'))];
    },
    rail() {
      const a = active(), d = digits(text) || [new Set(), new Set()], last = lastRun(), c = a?.coefficients || Array(18).fill(0), top = Math.max(1, ...c.map(Math.abs));
      return [
        [edited() && a ? 'active' : '', edited() && a ? 'Changed' : a ? a.rule : text.trim().toUpperCase().slice(0, 14) || 'Empty', dots(9, 2, i => d[i / 9 | 0].has(String(i % 9)))],
        [phase === 'compile' ? 'active' : error ? 'fail' : '', phase === 'compile' ? 'Compiling' : error ? 'Refused' : a ? '18 weights' : 'Waiting', s('svg', {viewBox: '0 0 90 26'}, c.map((v, i) => s('rect', {x: i * 5, width: 3, y: v > 0 ? 13 - 11 * v / top : 13 - (v ? 0 : .7), height: v ? 11 * Math.abs(v) / top : 1.4, rx: .7, fill: v > 0 ? '#e6a66a' : v < 0 ? '#9dbdf5' : '#647a99'})))],
        ['', a ? `${a.checked} of 512` : 'Waiting', ticks(32, 10, !!a)],
        [phase === 'run' || model === 'loading' ? 'active' : runError ? 'fail' : '', phase === 'run' ? 'Running' : model === 'loading' ? 'Loading' : runError ? 'No output' : last ? '25 cells' : model === 'ready' ? 'Ready' : 'Not loaded', dots(5, 5, i => last?.compiled.board[i] === '1')],
        ['', versions.length > 1 ? `${versions.length} versions` : a ? '1 version' : 'None yet', trail(versions.length)]];
    },
    detail(k) {
      const a = active(), last = lastRun(), other = otherRun();
      if (k === 1) return [
        h('div', {}, h('p', {class: 'says'}, inWords(text) || 'This is outside the supported contracts. Compile it to see the refusal.'), h('p', {class: 'soft small'}, 'Each cell on the 5×5 board looks at its eight neighbors. 262,144 contracts are supported. Anything else is refused.')),
        h('div', {}, h('label', {class: 'label', for: 'rule'}, 'The same contract, written out'), h('input', {id: 'rule', type: 'text', value: text, spellcheck: 'false', autocomplete: 'off', disabled: busy(), oninput: e => { text = e.target.value; error = ''; update(); }, onkeydown: e => e.key === 'Enter' && compile(text)}),
          h('button', {id: 'bad', type: 'button', class: 'small', disabled: busy(), onclick: () => { text = 'B9/S23'; compile(text); }}, 'Try an unsupported contract'))];
      if (k === 2) return [
        h('div', {}, error ? h('p', {class: 'error'}, error) : h('p', {}, a ? 'Your contract became 18 weights. The pretrained weights are unchanged.' : 'Compiling turns the contract into 18 weights beside the pretrained model.'),
          h('div', {}, h('label', {class: 'label', for: 'model-a'}, 'Pretrained model'), h('select', {id: 'model-a'}, h('option', {}, 'SmolLM2-135M'), h('option', {disabled: true}, 'Other models need the local workbench'))),
          h('p', {class: 'soft small'}, 'This family uses an open, direct method. The private compiler is not part of this page.')),
        h('div', {}, a && !error && hashes([['Compiled weights, SHA-256', a.sha256], ['Pretrained model, SHA-256', CHECKPOINT]]))];
      if (k === 3) return [
        h('div', {}, h('p', {class: 'big'}, a ? `${a.checked} of 512 cases match` : 'Not checked yet'), h('p', {class: 'soft'}, a ? `Every cell and neighbor combination was tested against ${a.rule}.` : 'Compiled weights are tested on all 512 possible cases. One mismatch stops them.'), a && hashes([['Compiled weights, SHA-256', a.sha256]])),
        h('div', {}, h('details', {id: 'd-receipt'}, h('summary', {}, 'Receipt'), a && h('pre', {id: 'receipt', tabindex: 0, role: 'region', 'aria-label': 'Receipt'}, JSON.stringify({contract: a.rule, method: 'open direct interpolation', weights: a.coefficients, weights_sha256: a.sha256, cases_checked: a.checked, cases_wrong: 0, compile_and_check_ms: +a.ms.toFixed(2), pretrained_model_sha256: CHECKPOINT}, null, 1))),
          h('details', {id: 'd-limits'}, h('summary', {}, 'What this check covers'), h('p', {class: 'soft small'}, 'It covers the compiled weights, case by case. It ships in the same runtime as the compiler, so it is not a separate checker. Each output cell must also be the model’s own top choice, or the run is refused.')))];
      if (k === 4) return [
        h('div', {}, h('p', {class: last && 'big'}, last ? `25 tokens in ${(last.compiled.elapsedMs / 1000).toFixed(1)} s` : 'The model reads the board and writes 25 tokens, one for each cell.'), h('p', {class: 'soft'}, last ? `The smallest lead over any other token was ${last.compiled.minMargin.toFixed(1)}.` : 'It needs about 1 GB of memory. Your contract and board stay in this browser.'),
          h('label', {class: 'check'}, h('input', {id: 'compare', type: 'checkbox', checked: compare, disabled: busy(), onchange: e => { compare = e.target.checked; }}), 'Also run the original model')),
        h('div', {class: 'boards'}, last?.original && h('figure', {}, h('figcaption', {}, 'Original model'), grid(last.original.board)), last?.original && h('span', {}), other && h('figure', {}, h('figcaption', {}, `Earlier, ${other.rule}`), grid(other.compiled.board)))];
      return [
        h('div', {}, h('p', {}, 'Change the contract and compile again. Undo reinstalls the earlier weights and compares their hash.'), h('p', {class: 'soft small'}, 'The pretrained model is never modified, so there is always a way back.')),
        h('ol', {class: 'lines'}, log.length ? log.map((e, i) => h('li', {class: i === log.length - 1 && 'ok'}, h('div', {}, `${e.title}${e.title.startsWith('Undid') ? ', back to' : ''} ${e.rule}`, e.note && h('div', {class: 'soft small'}, e.note)), h('span', {class: 'mono'}, e.sha256.slice(0, 10)))).reverse() : h('li', {}, 'No versions yet'))];
    }
  };
}
