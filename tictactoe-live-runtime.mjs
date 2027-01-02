// Exact edited stock checkpoint, generic causal LM computation. No policy table or residual injection.
export const MODEL = Object.freeze({
  name:'SmolLM2-135M — Contract Tic-Tac-Toe',
  bytes:339867520, dataBytes:339831936,
  scalarCount:152215488, tensors:317,
  sha256:'e8f90067833a3a35c8c9cba62b06e05532cba3bf05e49cc45406d93185bd04cb'
});
export const WASM_SHA='2f9662de9800f65c2f1da4b90f6caa9384a1181d8316b08748b18ce4c35d2894';
const D=576,F=1536,K=192,V=49152,L=35,T=10;
function assert(ok,message){if(!ok)throw Error(message)}
export async function digest(buf){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('')}
export async function fetchExact(url,progress=()=>{}){
  // No public checkpoint request is made until the visitor explicitly opts in.
  const r=await fetch(url,{mode:'cors',credentials:'omit',cache:'no-store'});
  assert(r.ok,`Model download failed (${r.status}).`);
  const declared=Number(r.headers.get('Content-Length'));
  if(declared)assert(declared===MODEL.bytes,'Unexpected checkpoint download size.');
  assert(r.body,'This browser cannot stream model bytes.');
  const output=new Uint8Array(MODEL.bytes),reader=r.body.getReader();let size=0;
  for(;;){const {value,done}=await reader.read();if(done)break;
    assert(size+value.length<=MODEL.bytes,'Checkpoint exceeds pinned size.');
    output.set(value,size);size+=value.length;progress(size,MODEL.bytes);}
  assert(size===MODEL.bytes,'Checkpoint download was incomplete.');return output.buffer;
}
export function readTensors(buffer){
  assert(buffer instanceof ArrayBuffer&&buffer.byteLength===MODEL.bytes,'Unexpected checkpoint file size.');
  const view=new DataView(buffer),n=Number(view.getBigUint64(0,true));
  assert(Number.isInteger(n)&&n>0&&n<1000000,'Invalid safetensors header.');
  const dataStart=n+8,header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,n)));
  assert(buffer.byteLength-dataStart===MODEL.dataBytes,'Unexpected tensor payload size.');
  let element=0;const tensors=[],intervals=[];
  function tensor(name,shape,dtype){
    const t=header[name],scalars=shape.reduce((x,y)=>x*y,1),width=dtype==='F32'?4:2;
    assert(t?.dtype===dtype&&JSON.stringify(t.shape)===JSON.stringify(shape),`Unexpected shape or dtype for ${name}.`);
    const [a,b]=t.data_offsets||[];
    assert(Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&a%width===0&&b-a===width*scalars&&b<=MODEL.dataBytes,'Invalid tensor offsets.');
    assert(element%4===0,'Unaligned model tensor.');
    tensors.push({name,shape,dtype,offset:element,source:dataStart+a,scalars});intervals.push([a,b]);element+=scalars;
  }
  for(let l=0;l<L;l++){
    const p='model.layers.'+l+'.',t=l<5?'F32':'BF16';
    tensor(p+'input_layernorm.weight',[D],t);
    tensor(p+'self_attn.q_proj.weight',[D,D],t);
    tensor(p+'self_attn.k_proj.weight',[K,D],t);
    tensor(p+'self_attn.v_proj.weight',[K,D],t);
    tensor(p+'self_attn.o_proj.weight',[D,D],t);
    tensor(p+'post_attention_layernorm.weight',[D],t);
    tensor(p+'mlp.gate_proj.weight',[F,D],t);
    tensor(p+'mlp.up_proj.weight',[F,D],t);
    tensor(p+'mlp.down_proj.weight',[D,F],t);
  }
  tensor('model.embed_tokens.weight',[V,D],'BF16');tensor('model.norm.weight',[D],'BF16');
  intervals.sort((a,b)=>a[0]-b[0]);let end=0;
  for(const [a,b] of intervals){assert(a===end,'Overlapping or missing tensor bytes.');end=b}
  assert(end===MODEL.dataBytes&&Object.keys(header).length===MODEL.tensors+1&&tensors.length===MODEL.tensors&&element===MODEL.scalarCount,'Unexpected tensor set.');
  return tensors;
}
export class LiveTicTacToe {
  static async load(checkpoint,wasm,progress=()=>{}){
    assert(crypto?.subtle,'A secure context is required for checkpoint integrity checking.');
    assert(new Uint8Array(new Uint16Array([1]).buffer)[0]===1,'Unsupported host byte order.');
    progress('Checking the exact edited checkpoint SHA-256.');assert(await digest(checkpoint)===MODEL.sha256,'Model hash does not match the pinned edited checkpoint.');
    assert(await digest(wasm)===WASM_SHA,'WASM runtime hash does not match the pinned asset.');
    const tensors=readTensors(checkpoint);
    progress('Allocating full stock-model FP32 weights (~610 MB).');
    const {instance}=await WebAssembly.instantiate(wasm,{env:{js_exp:Math.exp,js_sqrt:Math.sqrt}});
    const x=instance.exports;
    const dest=new Uint32Array(x.memory.buffer,x.model_ptr(),MODEL.scalarCount);
    const offsets=new Uint32Array(x.memory.buffer,x.offset_ptr(),tensors.length);
    for(let k=0;k<tensors.length;k++){
      const t=tensors[k];offsets[k]=t.offset;
      if(t.dtype==='F32')dest.set(new Uint32Array(checkpoint,t.source,t.scalars),t.offset);
      else{
        // Every BF16 bit is retained in the high 16 bits of an exact FP32 scalar.
        const src=new Uint16Array(checkpoint,t.source,t.scalars);
        for(let j=0;j<t.scalars;j++)dest[t.offset+j]=src[j]<<16;
      }
      if(k%36===0)progress(`Binding actual model tensors: ${k+1} / ${tensors.length}.`);
    }
    const rope=new Float32Array(x.memory.buffer,x.rope_ptr(),T*64);
    for(let pos=0;pos<T;pos++)for(let j=0;j<32;j++){
      const angle=pos/(100000**(2*j/64));rope[pos*64+j]=Math.cos(angle);rope[pos*64+j+32]=Math.sin(angle);
    }
    assert(x.load_model()===1,'Checkpoint refused.');
    progress('Exact checkpoint bound: 317 tensors, 35 standard transformer blocks.');
    return new LiveTicTacToe(x);
  }
  constructor(x){this.x=x}
  infer(board){
    assert(typeof board==='string'&&/^[012]{9}$/.test(board),'Expected nine board trits.');
    const t0=performance.now(),x=this.x;x.reset_seq();
    for(const id of [...board].map(b=>32+Number(b)).concat([4]))assert(x.forward(id)===1,'Model refused a prefix token.');
    const token=x.emit(),status=new Float32Array(x.memory.buffer,x.status_ptr(),4);
    assert(token>=0&&Number.isFinite(status[0])&&Number.isFinite(status[1])&&status[1]>0,'The full model output is nonfinite or ambiguous; no move was substituted.');
    return {board,token,margin:status[1],elapsedMs:performance.now()-t0};
  }
}
