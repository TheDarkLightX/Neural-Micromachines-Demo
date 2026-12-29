/* Fixed-purpose, public SAT browser bridge. No arbitrary model prompt or direction API. */
import {LocalNeuralLife, MODEL, fetchBuffer} from "./life-runtime.mjs";
import "./sat-spec.js";
import "./sat-direct-circuit.js";
const S=globalThis.SatSpec,C=globalThis.SatDirectCircuit;
let machine=null,qualified=false,expandedHash=null,running=false;
const progress=text=>postMessage({kind:"progress",text});
const assert=(cond,msg)=>{if(!cond)throw Error(msg)};
function rawText(ids){return ids.map(i=>i===32?"0":i===33?"1":"?").join("")}
async function modelFingerprint(x){
  // Fixed public checkpoint expanded bytes; chunk digests avoid copying a single 538 MB buffer.
  const length=MODEL.dataBytes*2,ptr=x.model_ptr(),block=4*1024*1024;
  const digests=new Uint8Array(Math.ceil(length/block)*32);
  for(let p=0,i=0;p<length;p+=block,i++){
    const view=new Uint8Array(x.memory.buffer,ptr+p,Math.min(block,length-p));
    digests.set(new Uint8Array(await crypto.subtle.digest("SHA-256",view)),i*32);
  }
  // SHA-256 of ordered per-block SHA-256 values, not a raw-model or checkpoint digest.
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",digests)),b=>b.toString(16).padStart(2,"0")).join("");
}
function inferFixed(wire,attached,checkInactive=false){
  const contract=S.validateWire(wire);assert(contract.ok,contract.error);
  assert(machine,"Model not loaded");
  const x=machine.x,ids=[19,...Array.from(wire,c=>c==="1"?33:32),45];
  let circuitBits=null;
  if(attached){
    for(let i=0;i<24;i++)assert(x.read_board_cell(i,ids[i+1])===1,"Embedding reader refused SAT input");
    const cells=Array.from(new Float32Array(x.memory.buffer,x.board_ptr(),24));
    assert(cells.every(v=>v===0||v===1)&&cells.join("")===wire,"Frozen binary reader did not reproduce exact input");
    // Public fixed affine/ReLU circuit, not the direct reference SAT oracle.
    circuitBits=C.evaluate(cells.join(""));
  }
  x.reset_seq();const start=performance.now();
  for(const id of ids)assert(x.forward(id)===1,"Model refused a prefix token");
  const generatedTokenIds=[];let minMargin=Infinity,maxNorm=0,inactiveLogitChecks=0;
  const stat=new Float32Array(x.memory.buffer,x.status_ptr(),4);
  for(let i=0;i<5;i++){
    // This output direction comes only from the verified fixed numeric circuit.
    const dir=attached?Number(circuitBits[i]):-1;
    let saved=null;
    if(attached&&checkInactive){assert(x.emit(-1)>=0,"Unmodified control refused");saved=new Uint32Array(new Uint32Array(x.memory.buffer,x.logits_ptr(),49152));}
    const token=x.emit(dir);assert(token>=0,"Model output refused ("+token+")");
    assert(Number.isFinite(stat[0])&&Number.isFinite(stat[1]),"Nonfinite output");
    minMargin=Math.min(minMargin,stat[1]);maxNorm=Math.max(maxNorm,stat[0]);
    if(attached)assert(token===32+dir&&stat[1]>0&&stat[0]<=2048,"Actual model argmax did not match the circuit; no output substituted");
    if(saved){
      assert(x.emit(-1)>=0,"Inactive replay refused");
      const replay=new Uint32Array(x.memory.buffer,x.logits_ptr(),49152);
      for(let k=0;k<replay.length;k++)assert(saved[k]===replay[k],"Unmodified same-history logits changed");
      inactiveLogitChecks++;
    }
    generatedTokenIds.push(token);
    if(i<4)assert(x.forward(token)===1,"Model refused its actual emitted token");
  }
  return {kind:"actual-frozen-host",source:"actual-host",model:MODEL.name,revision:MODEL.revision,generatedTokenIds,text:rawText(generatedTokenIds),minMargin,maxNorm,elapsedMs:performance.now()-start,inactiveLogitChecks};
}
async function load(){
  assert(!machine,"Model already loaded");
  const [checkpoint,wasm,protocol]=await Promise.all([
    fetchBuffer(MODEL.url,(n,total)=>progress("Downloading public checkpoint: "+Math.round(n/1048576)+" MiB"+(total?" / "+Math.round(total/1048576)+" MiB":""))),
    fetchBuffer(new URL("./neural-life.wasm",import.meta.url)),
    fetchBuffer(new URL("./life-protocol.f32",import.meta.url))
  ]);
  machine=await LocalNeuralLife.load(checkpoint,wasm,protocol,progress);
  progress("Fingerprinting frozen model and checking actual SAT admission cases.");
  expandedHash=await modelFingerprint(machine.x);
  // Fixed admission examples: one nonzero SAT witness and one nonempty contradiction.
  const cases=["000001100000100010101000","000100000010000001010000"];
  const admission=[];
  for(const wire of cases){
    const observed=inferFixed(wire,true,true);
    // Scoring occurs only after actual emitted token IDs, never supplies the answer.
    assert(observed.text===S.evaluate(wire).answer,"Browser SAT admission failed");
    admission.push({...observed,wire});
  }
  assert(expandedHash===await modelFingerprint(machine.x),"Frozen model state changed during admission");
  qualified=true;
  return {actualBrowserSAT:true,revision:MODEL.revision,model:MODEL.name,
    expandedChunkFingerprint:expandedHash,modelWeightsUnchanged:true,admission,
    inactiveLogitPositions:admission.reduce((s,c)=>s+c.inactiveLogitChecks,0)};
}
onmessage=async event=>{
  const {kind,id,wire}=event.data||{};
  if(running){postMessage({kind:"error",id,error:"Another explicit operation is in progress"});return;}
  running=true;
  try{
    if(kind==="load"){
      const qualification=await load();
      postMessage({kind:"ready",id,qualification});return;
    }
    if(kind==="infer"){
      assert(qualified,"Actual browser admission is required");
      assert(S.validateWire(wire).ok,"Invalid bounded SAT formula");
      const start=performance.now(),attached=inferFixed(wire,true),plain=inferFixed(wire,false);
      assert(expandedHash===await modelFingerprint(machine.x),"Frozen model state changed");
      postMessage({kind:"result",id,result:{...attached,plainTokenIds:plain.generatedTokenIds,plainText:plain.text,plainElapsedMs:plain.elapsedMs,expandedChunkFingerprint:expandedHash,modelWeightsUnchanged:true,totalMs:performance.now()-start}});return;
    }
    throw Error("Unknown fixed-purpose request");
  }catch(e){
    if(kind==="load"){machine=null;qualified=false;expandedHash=null}
    postMessage({kind:"error",id,error:String(e.message||e)});
  }finally{running=false;}
};
