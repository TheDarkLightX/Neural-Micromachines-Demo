// Tic-Tac-Toe contract family.
// Live: talks to the local workbench's own API. Recorded: replays one real run of that API.
// Neither path contains a move chooser. A model move is an API reply or a recorded token.
import {h, s, hashes, ticks, dots, trail, number} from './dom.mjs';

const STAGES = {queued: 'Waiting to start', compile: 'Compile contract into weights', verify: 'Check the compiled weights', materialize: 'Write the standalone model', 'verify-stock': 'Check the finished model', complete: 'Done'};
const ORDER = ['compile', 'verify', 'materialize', 'verify-stock'];
const RULES = {maker_wins: 'Wins', maker_loses: 'Loses'}, TIES = {lowest_index: 'Lowest number', highest_index: 'Highest number'};
const short = c => `line ${c.rules.line_outcome === 'maker_wins' ? 'wins' : 'loses'}, ${c.objective.tie_break === 'lowest_index' ? 'lowest' : 'highest'} square`;
const copy = x => JSON.parse(JSON.stringify(x));
const canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);

async function api(path, token, body) {
  const r = await fetch(path, body === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Local-Token': token}, body: JSON.stringify(body)});
  let d; try { d = await r.json(); } catch { throw Error('The local workbench sent an unreadable reply.'); }
  if (!r.ok) throw Error(d.error || 'The local workbench refused the request.');
  return d;
}
// The launcher serves this page from 127.0.0.1, so no other address is ever probed.
export async function findLocal() {
  if (location.hostname !== '127.0.0.1') return null;
  try { const d = await api('/api/state'); return d.token && d.active?.contract ? d : null; } catch { return null; }
}

function liveSource(first) {
  let token = first.token;
  const view = d => ({id: d.id, contract: d.contract, receipt: d.receipt, qualified: d.qualified});
  return {
    live: true, start: () => ({active: view(first.active), versions: first.history.map(view)}),
    async compile(contract, onStep) {
      const {job} = await api('/api/compile', token, {contract});
      for (;;) {
        await new Promise(r => setTimeout(r, 600));
        const j = await api('/api/job/' + job);
        onStep(j.stage, j.steps);
        if (j.stage === 'failed') throw Error(j.error || 'The compiler stopped.');
        if (j.stage === 'complete') break;
      }
      const d = await api('/api/state'); token = d.token; return view(d.active);
    },
    select: async id => view((await api('/api/select', token, {id})).active),
    async move(board, v) { const r = await api('/api/move', token, {board, checkpoint: v.id}); if (r.checkpoint !== v.id || r.board !== board) throw Error('The reply was for another board or version.'); return {token: r.model_token_id, symbol: r.symbol, seconds: r.elapsed_seconds}; },
    // Shows who won, from the contract's own list of lines. It never suggests a move.
    end(board, v) {
      for (const p of '12') if (v.contract.rules.winning_triples.some(l => l.every(i => board[i] === p))) return v.contract.rules.line_outcome === 'maker_loses' ? (p === '1' ? '2' : '1') : p;
      return board.includes('0') ? null : '=';
    }
  };
}
async function recordedSource() {
  const get = async p => { const r = await fetch(new URL(p, import.meta.url)); if (!r.ok) throw Error('The recording did not load.'); return r.json(); };
  const [run, obs] = await Promise.all([get('./evidence/tictactoe/recorded-run.json'), get('./evidence/tictactoe/moves.json')]);
  const edit = copy(run.contract); edit.objective.tie_break = run.edit.to;
  const original = {id: 'original', contract: run.contract, receipt: run.original.receipt, qualified: true}, edited = {id: 'edited', contract: edit, receipt: run.edit.receipt, qualified: false};
  const symbol = t => t >= 32 && t <= 40 ? String(t - 32) : {72: 'X', 63: 'O', 45: '='}[t];
  return {
    live: false, start: () => ({active: original, versions: [original]}),
    async compile(contract, onStep) {
      if (canon(contract) !== canon(edit)) throw Error('There is no recording of this contract. The recorded edit changes only the tie-break, to the highest-numbered square. The local workbench can compile other supported contracts.');
      for (let i = 0; i < run.edit.steps.length; i++) { onStep(run.edit.steps[i].stage, run.edit.steps.slice(0, i)); await new Promise(r => setTimeout(r, 700)); }
      onStep('complete', run.edit.steps); return edited;
    },
    select: async () => original,
    async move(board, v) {
      if (v.id === 'edited') { if (board !== '000000000') throw Error('Only this version’s opening move was recorded. Undo to play a full recorded game.'); const o = run.edit.opening; return {token: o.model_token_id, symbol: o.symbol, seconds: o.elapsed_seconds}; }
      const t = obs.moves[board]; if (!t) throw Error('This board is not in the recording.');
      return {token: t, symbol: symbol(t), seconds: null};
    },
    end(board, v) { if (v.id === 'edited') return null; const t = obs.final[board]; return t ? {X: '1', O: '2', '=': '='}[symbol(t)] : null; }
  };
}

export function createGame(update, say, go, local) {
  let src = null, failed = '', versions = [], stack = [], draft = '', error = '', job = null, log = [];
  let board = '000000000', human = '1', thinking = false, gameError = '', output = null, lastMove = -1, epoch = 0;
  const active = () => stack.at(-1), parsed = () => { try { return JSON.parse(draft); } catch { return null; } };
  const edited = () => canon(parsed()) !== canon(active().contract), busy = () => !!job && !job.done || thinking;
  const turn = () => [...board].filter(c => c === '1').length === [...board].filter(c => c === '2').length ? '1' : '2';
  const show = v => { draft = JSON.stringify(v.contract, null, 2); };

  async function begin() {
    try {
      src = local ? liveSource(local) : await recordedSource();
      const d = src.start(); versions = d.versions; stack = d.active.id === 'original' ? [d.active] : [versions.find(v => v.id === 'original') || versions[0], d.active].filter(Boolean);
      show(active()); log = stack.map((v, i) => ({title: i ? 'Running version' : 'Starting version', v}));
    } catch (e) { failed = e.message; }
    update();
  }
  async function newGame() {
    epoch++; board = '000000000'; gameError = ''; output = null; lastMove = -1; thinking = false; update(); await reply();
  }
  async function reply() {
    const v = active(), e = epoch;
    if (thinking || gameError || src.end(board, v) || turn() === human) return;
    thinking = true; update();
    try {
      const asked = board, r = await src.move(asked, v); if (e !== epoch) return;
      const i = Number(r.symbol); if (!/^[0-8]$/.test(r.symbol) || board[i] !== '0') throw Error('The model gave an illegal move.');
      board = board.slice(0, i) + turn() + board.slice(i + 1); lastMove = i; output = r;
      if (asked === '000000000') { const entry = log.findLast(x => x.v.id === v.id); if (entry) entry.opening = i; }
      say(`The model plays square ${i}.` + (src.end(board, v) ? ' ' + status() : ''));
    } catch (x) { if (e === epoch) { gameError = x.message.replace(/\.?\s*$/, '.') + ' No move was substituted.'; say(gameError); } }
    if (e === epoch) { thinking = false; update(); }
  }
  async function play(i) { if (busy() || board[i] !== '0' || turn() !== human) return; board = board.slice(0, i) + human + board.slice(i + 1); lastMove = i; update(); await reply(); if (src.end(board, active())) say(status()); }
  function status() {
    const end = src.end(board, active());
    if (gameError) return 'Stopped.';
    if (end) return end === '=' ? 'Draw. Nobody wins.' : end === human ? 'You win.' : 'The model wins.';
    return thinking ? 'The model is thinking.' : !src.live && active().id === 'edited' && output ? `Opens at square ${output.symbol}.` : 'Your turn.';
  }
  async function compile() {
    if (busy()) return; error = '';
    const c = parsed(); if (!c) { error = 'This is not valid JSON, so nothing was compiled.'; job = null; go(2); update(); return; }
    job = {stage: 'queued', steps: []}; go(2); update();
    try {
      const v = await src.compile(c, (stage, steps) => { job = {stage, steps}; go(stage.startsWith('verify') ? 3 : 2); update(); });
      job = {stage: 'complete', steps: job.steps, done: true}; stack.push(v); if (!versions.some(x => x.id === v.id)) versions.push(v);
      log.push({title: 'Compiled', v}); show(v); say('The new version passed its check and is now running.');
      human = '2'; go(3); await newGame();
    } catch (e) {
      error = e.message; job = job.steps.length || job.stage !== 'queued' ? {...job, done: true, failed: true} : null;
      say('Not compiled. ' + error); go(2); update();
    }
  }
  async function undo() {
    if (busy() || stack.length < 2) return;
    const target = stack.at(-2);
    try {
      const v = await src.select(target.id); if (v.receipt.full_model_sha256 !== target.receipt.full_model_sha256) throw Error('The restored model has a different hash.');
      stack.pop(); job = null; error = ''; show(v); log.push({title: 'Undone', v, note: 'Same model file as before, by hash.'}); say('The earlier version is running again.'); human = '2'; go(5); await newGame();
    } catch (e) { error = e.message; go(2); update(); }
  }
  const wait = () => [h('p', {class: failed ? 'error' : 'soft'}, failed || 'Loading')];
  const edit = set => { const c = parsed(); if (c?.rules && c?.objective) { set(c); draft = JSON.stringify(c, null, 2); error = ''; go(1); update(); } };
  const pair = (name, label, options, value, set) => h('fieldset', {}, h('legend', {}, label), h('div', {class: 'switch'}, Object.entries(options).map(([k, t]) => h('label', {}, h('input', {type: 'radio', name, id: name + '-' + k, checked: value === k, disabled: busy(), onchange: () => edit(c => set(c, k))}), h('span', {}, t)))));
  const mark = c => c === '1' ? s('svg', {class: 'x', viewBox: '0 0 24 24'}, s('path', {d: 'M4 4l16 16M20 4L4 20'})) : s('svg', {class: 'o', viewBox: '0 0 24 24'}, s('circle', {cx: 12, cy: 12, r: 9}));

  begin();
  return {
    mode: () => local ? ['', 'Live in your local workbench'] : ['recorded', 'Recorded from a real run, not live'],
    contract() {
      if (!src) return wait(); const c = parsed(), running = job && !job.done;
      const atStart = !src.live && active().id === 'original' && !edited();
      return [
        h('h3', {}, 'Play perfectly. Never lose a game you can draw.'),
        pair('win', 'Three in a row', RULES, c?.rules?.line_outcome, (c, v) => { c.rules.line_outcome = v; }),
        pair('tie', 'Between equally good squares, take the', TIES, c?.objective?.tie_break, (c, v) => { c.objective.tie_break = v; }),
        h('div', {class: 'row end'}, h('button', {id: 'compile', type: 'button', class: 'primary', disabled: busy() || (c && !edited()), onclick: compile}, running ? 'Compiling' : c && !edited() ? 'Compiled' : 'Compile'),
          stack.length > 1 && h('button', {id: 'undo', type: 'button', class: 'quiet', disabled: busy(), onclick: undo}, 'Undo'),
          atStart && h('p', {class: 'soft small'}, 'Try “Highest number”, then compile'))];
    },
    model() {
      if (!src) return wait(); const v = active(), end = src.end(board, v), compiling = job && !job.done, only = !src.live && v.id === 'edited';
      return [
        h('div', {class: 'play'},
          h('div', {class: 'ttt', role: 'group', 'aria-label': 'Tic-Tac-Toe board'}, [...board].map((c, i) => h('button', {id: 'sq' + i, type: 'button', class: i === lastMove && 'last', disabled: compiling || thinking || !!end || !!gameError || only || c !== '0' || turn() !== human, 'aria-label': `Square ${i}, ${c === '0' ? 'empty' : c === '1' ? 'X' : 'O'}`, onclick: () => play(i)}, c === '0' ? h('small', {}, i) : mark(c)))),
          h('div', {}, h('p', {class: 'status'}, status()),
            gameError ? h('p', {class: 'error small'}, gameError) : h('p', {class: 'soft small'}, only ? 'Only this version’s opening was recorded. Undo to play a full game.' : src.live ? 'Every reply comes from the compiled model.' : 'Every reply is what the real model wrote for that board.'))),
        h('div', {class: 'row end'}, h('div', {class: 'switch', role: 'radiogroup', 'aria-label': 'Your side'}, [['1', 'You go first'], ['2', 'Model first']].map(([k, t]) => h('label', {}, h('input', {type: 'radio', name: 'side', id: 'side-' + k, checked: human === k, disabled: compiling || thinking, onchange: () => { human = k; newGame(); }}), h('span', {}, t)))),
          h('button', {id: 'new', type: 'button', disabled: compiling || thinking, onclick: newGame}, 'New game'))];
    },
    rail() {
      if (!src) return Array(5).fill(['', 'Loading', trail(0)]);
      const running = job && !job.done, checking = running && job.stage.startsWith('verify'), c = parsed(), pick = {lowest_index: 0, highest_index: 8}[c?.objective?.tie_break];
      return [
        [edited() ? 'active' : '', edited() ? 'Changed' : 'In use', dots(3, 3, i => i === pick)],
        [running && !checking ? 'active' : error ? 'fail' : '', running ? (checking ? 'Written' : 'Compiling') : error ? 'Refused' : 'In place', s('svg', {viewBox: '0 0 54 26'}, [0, 1, 2, 3, 4].map(i => s('rect', {y: i * 3, width: 54, height: 2, rx: 1, fill: '#e6a66a'})), [0, 1, 2].map(i => s('rect', {y: 17 + i * 3.5, width: 54, height: 1.4, rx: .7, fill: '#9dbdf5'})))],
        [checking ? 'active' : '', running ? (checking ? 'Checking' : 'Waiting') : number(active().receipt.all_policy_entries), ticks(27, 10, !running)],
        [thinking ? 'active' : gameError ? 'fail' : '', thinking ? 'Model moving' : gameError ? 'Stopped' : output ? `Chose ${output.symbol}` : 'Ready', dots(3, 3, i => board[i] !== '0', i => board[i] === '1' ? '#9dbdf5' : '#e6a66a')],
        ['', `${stack.length} version${stack.length > 1 ? 's' : ''}`, trail(stack.length)]];
    },
    detail(k) {
      if (!src) return wait(); const v = active(), r = v.receipt, running = job && !job.done, steps = job?.steps || [], before = stack.at(-2);
      if (k === 1) return [
        h('div', {}, h('p', {}, 'The contract fixes the rules, the goal and how to break ties. Here you can change the winning rule and the tie-break. Anything else is refused.'), h('p', {class: 'soft small'}, 'Squares are numbered 0 to 8, left to right, top to bottom.')),
        h('details', {id: 'd-json'}, h('summary', {}, 'Edit the full contract as JSON'), h('textarea', {id: 'json', spellcheck: 'false', 'aria-label': 'Contract JSON', disabled: busy(), value: draft, oninput: e => { draft = e.target.value; error = ''; update(); }}))];
      if (k === 2) return [
        h('div', {}, error ? h('p', {class: 'error'}, error, job?.failed ? ' The earlier version is still running.' : '') : h('p', {}, 'The compiler adds new layers to the pretrained model. All ', number(r.pretrained_scalars_unchanged), ' original weights stay the same.'),
          h('div', {}, h('label', {class: 'label', for: 'model-b'}, 'Pretrained model'), h('select', {id: 'model-b'}, h('option', {}, 'SmolLM2-135M'), h('option', {disabled: true}, src.live ? 'Instruct version: start the workbench with that base' : 'SmolLM2-135M-Instruct: see Evidence')))),
        h('div', {}, job && !(job.failed && !steps.length) ? [h('ol', {class: 'lines'}, ORDER.map(k => { const d = steps.find(x => x.stage === k); return h('li', {class: d && 'ok'}, STAGES[k], h('span', {}, d ? `${d.seconds.toFixed(1)} s` : job.failed ? 'Not done' : job.stage === k ? 'Running' : '')); })), !src.live && h('p', {class: 'soft small'}, 'Recorded times. This replay is faster.')] : null,
          !running && hashes([['Running model, SHA-256', r.full_model_sha256]]))];
      if (k === 3) return running ? [h('div', {}, h('p', {class: 'big'}, 'Checking'), h('p', {class: 'soft'}, 'The new weights run only if this finds no mismatch.'))] : [
        h('div', {}, h('p', {class: 'big'}, `${number(r.all_policy_entries - r.wrong_policy_entries)} of ${number(r.all_policy_entries)} boards match`), h('p', {class: 'soft'}, v.qualified ? 'This version was also followed through all 782 ways a person can play. It never loses.' : 'This new version has not had the full-game replay that the original had.'), hashes([['Running model, SHA-256', r.full_model_sha256], before && ['Previous model, SHA-256', before.receipt.full_model_sha256]].filter(Boolean))),
        h('div', {}, h('details', {id: 'd-receipt'}, h('summary', {}, 'Receipt'), h('pre', {id: 'receipt', tabindex: 0, role: 'region', 'aria-label': 'Receipt'}, JSON.stringify(r, null, 1))),
          h('details', {id: 'd-limits'}, h('summary', {}, 'What this check covers'), h('p', {class: 'soft small'}, 'A separate checker works out the right answer for every board from the contract, then compares it with the compiled weights. It does not use the compiler’s code or answer table. It assumes ideal arithmetic inside the network, so real runs are tested separately.')))];
      if (k === 4) return [
        h('div', {}, h('p', {class: output && 'big'}, output ? `“${output.symbol}”, token ${output.token}` : 'The model gets the board as nine tokens and answers with one.'), h('p', {class: 'soft'}, output?.seconds ? `${output.seconds.toFixed(1)} s, including loading the model.` : output ? 'The model’s exact output for this board.' : 'This page checks that the move is legal and shows who won. It never picks a move.')),
        h('p', {class: 'soft'}, src.live ? '' : 'The recording holds 760 boards: every one the model can face in legal play, and every finished game.')];
      return [
        h('div', {}, h('p', {}, 'Change one rule and the same empty board gets a different opening. Undo brings back the earlier model file.')),
        h('ol', {class: 'lines'}, log.map((e, i) => h('li', {class: i === log.length - 1 && 'ok'}, h('div', {}, `${e.title}: ${short(e.v.contract)}`, h('div', {class: 'soft small'}, [e.opening !== undefined && `Opens at square ${e.opening}.`, e.note].filter(Boolean).join(' '))), h('span', {class: 'mono'}, e.v.receipt.full_model_sha256.slice(0, 10)))).reverse())];
    }
  };
}
