// node tests/check.mjs            checks the site
// node tests/check.mjs --release  also refuses while draft markers remain
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), read = p => readFileSync(join(root, p), 'utf8');
const sha = b => createHash('sha256').update(b).digest('hex'), problems = [], ok = (c, m) => c || problems.push(m);

// 1. Every local link and asset exists.
const pages = readdirSync(root).filter(f => f.endsWith('.html'));
let links = 0;
for (const p of pages) for (const [, u] of read(p).matchAll(/(?:href|src)="([^"]+)"/g)) {
  if (/^(https?:|data:|mailto:)/.test(u)) continue;
  const [file, hash] = u.split('?')[0].split('#'); links++;
  ok(!file || existsSync(join(root, file)), `${p}: missing ${u}`);
  if (hash && !['tictactoe', 'logic', 'upgrade'].includes(hash)) ok(read(file || p).includes(`id="${hash}"`), `${p}: no target for ${u}`);
}
const T = await import(pathToFileURL(join(root, 'templates.mjs')));
for (const t of T.templates) for (const u of [t.video?.src, t.video?.poster, t.video?.captions, t.liveAction?.href, ...t.links.map(l => l[1])].filter(u => u && !u.startsWith('http'))) { links++; ok(existsSync(join(root, u)), `template ${t.id}: missing ${u}`); }

// 2. The SAT files still match their published checksums.
for (const line of read('SAT-SHA256SUMS').trim().split('\n')) { const [h, f] = line.split(/\s+/); ok(sha(readFileSync(join(root, f))) === h, `SAT-SHA256SUMS: ${f} differs`); }

// 2b. The newly released recordings and evidence remain unchanged.
for (const line of read('DEMO-SHA256SUMS').trim().split('\n')) {
  const [h, f] = line.split(/\s+/);
  ok(sha(readFileSync(join(root, f))) === h, `DEMO-SHA256SUMS: ${f} differs`);
}
const data = p => JSON.parse(read('evidence/' + p));
const nim = data('nim/benchmark-summary.json');
ok(nim.scores.typed_edited.winning === 100 && nim.scores.natural_base.winning === 0 && data('nim/reachable-replay.json').actual_observed_policy_tree.terminals.ai_win === 196, 'Nim scores differ');
const dots = data('dots/replay-summary.json');
ok(dots.benchmark_exact === 100 && dots.reachable_exact === 434 && dots.observed_all_human_paths.paths === 3024 && dots.observed_all_human_paths.min_difference === 2, 'Dots results differ');
const circuit = data('circuit/proof-summary.json');
ok(circuit.edited_exact_100 === 100 && circuit.base_typed_raw === 0 && circuit.base_typed_constrained === 17 && circuit.observed_paths === 1329 && circuit.observed_losses === 0, 'Circuit Claim results differ');
const loop = data('contract-loop/recorded-run.json').observations;
ok(loop.before.result.status === 'UNSAT' && loop.after.result.status === 'SAT' && loop.after.result.x === 1 && loop.after.result.y === 2 && loop.undo.full_model_sha256 === loop.before.full_model_sha256 && loop.undo.result.status === 'UNSAT' && loop.before.status === 'experimental-numeric-refused', 'Contract edit/undo recording differs');
const mul = data('multiplication/extended-receipt.json'), biggest = mul.cases.find(c=>c.operand_digits.every(d=>d===32000));
ok(biggest?.match && biggest.output_digits === 64000 && Math.round(biggest.seconds * 1000) === 14337 && mul.unchanged, 'Multiplication evidence differs');
const graph = data('graph/receipt.json');
ok(graph.graphs === 120 && graph.distance_values === 296960 && graph.head_parameters === 7 && graph.cases.reduce((n,c)=>n+c.matched,0) === 296960 && graph.unchanged, 'Graph results differ');
const sat = data('qwen-sat/receipt.json');
ok(sat.cases.length === 24 && sat.cases.every(c=>c.match) && sat.head_parameters === 4 && sat.unchanged, 'Typed SAT results differ');
const adp = data('adp/qwen-receipt.json');
ok(adp.cases.length === 20 && adp.cases.every(c=>c.exact && c.actual.score===c.witness_cost) && adp.head_parameters === 180 && adp.unchanged, 'Neural ADP results differ');

// Live browser engine binds the exact edited checkpoint and actual qualification.
const live = data('tictactoe/browser-qualification.json');
ok(live.model_sha256 === 'e8f90067833a3a35c8c9cba62b06e05532cba3bf05e49cc45406d93185bd04cb' && live.matched===50 && live.total===50 && live.tensors===317, 'Live model qualification differs');
ok(sha(readFileSync(join(root,'neural-tictactoe.wasm')))===live.wasm_sha256 && live.expanded_weight_storage_sha256===live.expanded_weight_storage_sha256_after && live.independent_cpu_tensor_expansion_matches, 'Live model byte/tensor binding evidence differs');
ok(data('tictactoe/browser-ui-receipt.json').actual_browser_moves.length===9, 'Actual live game receipt differs');

// 3. The small move index is exactly the full recording.
const obs = JSON.parse(read('evidence/tictactoe/observations.json')), idx = JSON.parse(read('evidence/tictactoe/moves.json')), run = JSON.parse(read('evidence/tictactoe/recorded-run.json'));
ok(Object.keys(idx.moves).length + Object.keys(idx.final).length === obs.observations.length, 'moves.json: wrong size');
for (const o of obs.observations) ok((o.kind === 'terminal' ? idx.final : idx.moves)[o.board] === o.single_token_id, `moves.json: ${o.board} differs`);
ok(idx.model_sha256 === run.original.receipt.full_model_sha256 && run.undo.opening.full_model_sha256 === run.original.receipt.full_model_sha256, 'recorded run: model hashes disagree');
ok(run.original.opening.move === 0 && run.edit.opening.move === 8 && run.undo.opening.move === 0, 'recorded run: openings are not 0, 8, 0');

// 4. No private names in the files that would be published.
for (const f of readdirSync(root, {recursive: true})) if (/\.(m?js|html|css|json|md|py)$/.test(f) && !f.startsWith('.git') && !f.startsWith('tests')) {
  const hit = /astra-max|Crucible|\bN2[34]\b|build_contract|materialize\.py|PRIVATE|npz/.exec(read(f)); ok(!hit, `${f}: contains private term "${hit?.[0]}"`);
}

// 5. The published runtime compiles and checks every contract the workbench accepts, and refuses the rest.
const {LocalNeuralLife} = await import(pathToFileURL(join(root, 'life-runtime.mjs')));
const {instance} = await WebAssembly.instantiate(readFileSync(join(root, 'neural-life.wasm')), {env: {js_exp: Math.exp, js_sqrt: Math.sqrt}});
const m = new LocalNeuralLife(instance.exports), digits = n => [...'012345678'].filter((_, i) => n >> i & 1).join('');
const installed = () => sha(new Uint8Array(m.x.memory.buffer, m.x.rule_ptr(), 76));
m.installRule('B3/S23'); const first = installed(); m.installRule('B36/S23'); ok(installed() !== first, 'an edit did not change the weights'); m.installRule('B3/S23'); ok(installed() === first, 'undo did not restore the weights');
for (const bad of ['B9/S23', 'B33/S2', 'life', '']) { let refused = false; try { m.installRule(bad); } catch { refused = true; } ok(refused && m.rule.name === 'B3/S23' && installed() === first, `"${bad}" was not refused cleanly`); }
let count = 0; for (let b = 0; b < 512; b++) for (let s = 0; s < 512; s++) count += m.installRule(`B${digits(b)}/S${digits(s)}`).checked === 512;
ok(count === 262144, `only ${count} of 262144 contracts passed`);

if (process.argv.includes('--release')) ok(!read('index.html').includes('draft-notice'), 'index.html still has the draft notice');
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`Passed: ${links} links, ${obs.observations.length} recorded boards, ${count} contracts, all checksums.`);
