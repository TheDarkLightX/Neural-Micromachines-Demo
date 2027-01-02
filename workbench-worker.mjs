// Runs the published runtime. It adds no inference, compiling or checking logic of its own.
// Before the checkpoint is loaded it can already install and check a contract's weights,
// because that step needs only the pinned WebAssembly module.
import {LocalNeuralLife, MODEL, fetchBuffer} from './life-runtime.mjs';

const MODULE_SHA = 'ed3d93eba9ba7e970c126456d03786a530c13ab21dad3c945054a6a0e69af568';
const hex = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
const near = name => fetchBuffer(new URL(name, import.meta.url));
let machine = null, hasModel = false, active = null, busy = false;

async function compilerOnly() {
  const wasm = await near('./neural-life.wasm');
  if (await hex(wasm) !== MODULE_SHA) throw Error('The compiler module does not match its pinned hash.');
  const {instance} = await WebAssembly.instantiate(wasm, {env: {js_exp: Math.exp, js_sqrt: Math.sqrt}});
  return new LocalNeuralLife(instance.exports);
}
async function compile(rule) {
  machine ??= await compilerOnly();
  const start = performance.now();
  const r = machine.installRule(rule);            // refuses, and keeps the old weights, on any failure
  const ms = performance.now() - start;
  // Hash the weights where they are installed, not a copy of what was requested.
  const installed = new Uint8Array(machine.x.memory.buffer, machine.x.rule_ptr(), 76).slice();
  active = r.name;
  return {rule: r.name, coefficients: r.coefficients, checked: r.checked, sha256: await hex(installed), ms};
}
async function load(id) {
  if (hasModel) return {model: MODEL};
  machine = null;                                 // release the compiler-only instance first
  const [checkpoint, wasm, protocol] = await Promise.all([
    fetchBuffer(MODEL.url, (got, total) => postMessage({id, kind: 'download', got, total})), near('./neural-life.wasm'), near('./life-protocol.f32')]);
  machine = await LocalNeuralLife.load(checkpoint, wasm, protocol, text => postMessage({id, kind: 'progress', text}));
  hasModel = true;
  return {model: MODEL, restored: active ? await compile(active) : null};
}
onmessage = async ({data: {id, kind, rule, board, compare}}) => {
  if (busy) return postMessage({id, kind: 'error', message: 'Another step is still running.'});
  busy = true;
  try {
    let result;
    if (kind === 'compile') result = await compile(rule);
    else if (kind === 'load') result = await load(id);
    else if (kind === 'run') {
      if (!hasModel) throw Error('Load the model first.');
      const token = n => postMessage({id, kind: 'token', n});
      result = {compiled: machine.infer(board, true, token), original: compare ? machine.infer(board, false, token) : null};
    } else throw Error('Unknown request.');
    postMessage({id, kind: 'done', result});
  } catch (e) {
    postMessage({id, kind: 'error', message: String(e?.message || e)});
  } finally { busy = false; }
};
