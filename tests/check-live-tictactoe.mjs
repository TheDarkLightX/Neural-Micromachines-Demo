// Optional real-inference qualification. Run with a local exact edited checkpoint.
// Never used by the public game to choose a move.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {LiveTicTacToe,MODEL,WASM_SHA} from '../tictactoe-live-runtime.mjs';
const [checkpoint,out]=process.argv.slice(2);
if(!checkpoint||!out)throw Error('Usage: node tests/check-live-tictactoe.mjs /path/model.safetensors receipt.json');
const bytes=f=>{const b=fs.readFileSync(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
const x=await LiveTicTacToe.load(bytes(checkpoint),bytes(new URL('../neural-tictactoe.wasm',import.meta.url)),console.log);
const weights=()=>createHash('sha256').update(Buffer.from(x.x.memory.buffer,x.x.model_ptr(),MODEL.scalarCount*4)).digest('hex');
const before=weights();
const recording=JSON.parse(fs.readFileSync(new URL('../evidence/tictactoe/observations.json',import.meta.url)));
if(recording.actual_full_model_sha256!==MODEL.sha256)throw Error('Recorded model differs');
const obs=recording.observations;
const select=(a,n)=>Array.from({length:n},(_,i)=>a[Math.round(i*(a.length-1)/(n-1))]);
const cases=[...select(obs.filter(o=>o.kind==='AI-turn'),32),...select(obs.filter(o=>o.kind==='terminal'),16)];
for(const b of ['000010000','000000001']){if(!cases.some(x=>x.board===b))cases.push(obs.find(x=>x.board===b))}
const observed=[];for(const c of cases){
  const r=x.infer(c.board);observed.push({...r,expected:c.single_token_id,kind:c.kind,match:r.token===c.single_token_id});
  console.log(c.board,r.token,c.single_token_id,r.margin,r.elapsedMs.toFixed(1));
}
const after=weights();const receipt={model_sha256:MODEL.sha256,wasm_sha256:WASM_SHA,expanded_weight_storage_sha256:before,expanded_weight_storage_sha256_after:after,tensors:MODEL.tensors,scalar_count:MODEL.scalarCount,runtime:'Node '+process.version+'; generic WebAssembly SIMD, fresh 10-token sequence for each board; full-vocabulary greedy',matched:observed.filter(x=>x.match).length,total:observed.length,min_margin:Math.min(...observed.map(x=>x.margin)),min_ms:Math.min(...observed.map(x=>x.elapsedMs)),median_ms:observed.map(x=>x.elapsedMs).sort((a,b)=>a-b)[Math.floor(observed.length/2)],max_ms:Math.max(...observed.map(x=>x.elapsedMs)),cases:observed,scope:'Selected evenly spaced board observations from 760 recorded stock PyTorch boards, plus center and corner cases. This sample is not an exhaustive numerical qualification of all boards.'};
fs.writeFileSync(out,JSON.stringify(receipt,null,2)+'\n');
console.log('QUALIFICATION',receipt.matched,receipt.total,receipt.min_margin,receipt.median_ms,'weight bytes unchanged',before===after);
if(receipt.matched!==receipt.total||before!==after)process.exit(1);
