export const MODEL = Object.freeze({
  name:'HuggingFaceTB/SmolLM2-135M',
  revision:'93efa2f097d58c2a74874c7e644dbc9b0cee75a2',
  url:'https://huggingface.co/HuggingFaceTB/SmolLM2-135M/resolve/93efa2f097d58c2a74874c7e644dbc9b0cee75a2/model.safetensors',
  sha256:'80521b40281d6ce74e35c9282c22539e75aa0ac8578892b2a59955ef78d55da1',
  dataBytes:269030016,
});
const WASM_SHA='ed3d93eba9ba7e970c126456d03786a530c13ab21dad3c945054a6a0e69af568';
const PROTOCOL_SHA='3ea8b84540173ee8a3a12503ce543e3d97d81d0c7c9581221acc791cddb5406c';
const D=576,F=1536,K=192,V=49152,L=30,T=64,N=25;
function assert(ok,message){if(!ok)throw Error(message)}
function validateBoard(b){assert(typeof b==='string'&&/^[01]{25}$/.test(b),'A board must contain exactly 25 binary cells.')}
async function digest(buf){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('')}
async function checkHash(buf,expected,what){assert((await digest(buf))===expected,`${what} hash does not match the pinned asset.`)}
export async function fetchBuffer(url,progress=()=>{}){
  const response=await fetch(url,{mode:'cors',credentials:'omit'});
  assert(response.ok,`Download failed (${response.status}).`);
  const declared=Number(response.headers.get('Content-Length'));
  if(!response.body) return response.arrayBuffer();
  const reader=response.body.getReader();let chunks=[],size=0;
  for(;;){const {value,done}=await reader.read();if(done)break;chunks.push(value);size+=value.length;progress(size,declared||null)}
  let output=new Uint8Array(size),i=0;
  for(const c of chunks){output.set(c,i);i+=c.length}
  return output.buffer;
}
function readOffsets(buffer){
  const view=new DataView(buffer), headerLen=Number(view.getBigUint64(0,true));
  assert(headerLen>0&&headerLen<1000000,'Invalid safetensors header.');
  const dataStart=headerLen+8,header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,headerLen)));
  assert(buffer.byteLength-dataStart===MODEL.dataBytes,'Unexpected checkpoint tensor size.');
  const offsets=[],intervals=[];
  function tensor(name,shape){
    const t=header[name];
    assert(t?.dtype==='BF16'&&JSON.stringify(t.shape)===JSON.stringify(shape),`Unexpected shape/dtype for ${name}.`);
    const [a,b]=t.data_offsets;
    assert(Number.isInteger(a)&&a>=0&&a%2===0&&b-a===shape.reduce((x,y)=>x*y,2)&&b<=MODEL.dataBytes,'Invalid tensor offset.');
    intervals.push([a,b]);offsets.push(a/2);
  }
  for(let l=0;l<L;l++){
    const p='model.layers.'+l+'.';
    tensor(p+'input_layernorm.weight',[D]);
    tensor(p+'self_attn.q_proj.weight',[D,D]);
    tensor(p+'self_attn.k_proj.weight',[K,D]);
    tensor(p+'self_attn.v_proj.weight',[K,D]);
    tensor(p+'self_attn.o_proj.weight',[D,D]);
    tensor(p+'post_attention_layernorm.weight',[D]);
    tensor(p+'mlp.gate_proj.weight',[F,D]);
    tensor(p+'mlp.up_proj.weight',[F,D]);
    tensor(p+'mlp.down_proj.weight',[D,F]);
  }
  tensor('model.embed_tokens.weight',[V,D]);tensor('model.norm.weight',[D]);
  intervals.sort((a,b)=>a[0]-b[0]);let end=0;
  for(const [a,b] of intervals){assert(a===end,'Noncontiguous or overlapping weights.');end=b}
  assert(end===MODEL.dataBytes&&Object.keys(header).length===intervals.length+1,'Unexpected tensors.');
  return {offsets,dataStart};
}
function parseRule(s){
  assert(typeof s==='string'&&/^B[0-8]*\/S[0-8]*$/i.test(s.trim()),'Enter a valid B/S rule, e.g. B3/S23 or B36/S23.');
  const [birth,survive]=s.trim().toUpperCase().split('/').map(x=>x.slice(1));
  assert(new Set(birth).size===birth.length&&new Set(survive).size===survive.length,'Rule counts must not repeat.');
  const b=new Set([...birth].map(Number)),v=new Set([...survive].map(Number));
  const name='B'+[...b].sort().join('')+'/S'+[...v].sort().join('');
  return {name,b,v};
}
// Direct, public interpolation of the sampled rule: not private program discovery.
function interpolate(r){
  let samples=Array.from({length:18},(_,q)=>((q&1)?r.v:r.b).has(q>>1)?1:0);
  let coefficients=[samples[0],samples[1]-samples[0]];
  for(let i=1;i<=16;i++)coefficients.push(samples[i+1]-2*samples[i]+samples[i-1]);
  return coefficients;
}
export class LocalNeuralLife {
  static async load(checkpoint,wasm,protocol,progress=()=>{}){
    progress('Checking SHA-256 of public model and fixed module.');
    await checkHash(checkpoint,MODEL.sha256,'Model');await checkHash(wasm,WASM_SHA,'WASM module');await checkHash(protocol,PROTOCOL_SHA,'Fixed protocol');
    const {offsets,dataStart}=readOffsets(checkpoint);
    const {instance}=await WebAssembly.instantiate(wasm,{env:{js_exp:Math.exp,js_sqrt:Math.sqrt}});
    const x=instance.exports;
    progress('Loading exact BF16 weights as FP32 in WebAssembly.');
    new Uint8Array(x.memory.buffer,x.model_ptr(),MODEL.dataBytes).set(new Uint8Array(checkpoint,dataStart,MODEL.dataBytes));
    new Uint32Array(x.memory.buffer,x.offset_ptr(),offsets.length).set(offsets);
    new Uint8Array(x.memory.buffer,x.protocol_ptr(),protocol.byteLength).set(new Uint8Array(protocol));
    const rope=new Float32Array(x.memory.buffer,x.rope_ptr(),T*64);
    for(let pos=0;pos<T;pos++)for(let j=0;j<32;j++){
      const angle=pos/(100000**(2*j/64));rope[pos*64+j]=Math.cos(angle);rope[pos*64+j+32]=Math.sin(angle);
    }
    assert(x.load_model()===1,'Checkpoint expansion refused.');
    progress('Checking binary and delimiter readers over all 49,152 vocabulary rows.');
    assert(x.check_reader()===1,'Binary/delimiter reader check failed.');
    const machine=new LocalNeuralLife(x);
    const fixed=machine.installRule('B3/S23',true);
    progress('Module admitted: '+fixed.checked+' / 512 neighborhoods.');
    return machine;
  }
  constructor(exports){this.x=exports;this.rule=null}
  installRule(text,fixed=false){
    const r=parseRule(text), x=this.x;
    assert(!fixed||r.name==='B3/S23','The published four-hinge network is fixed to Conway Life.');
    const coeff=interpolate(r);let old=this.rule;
    const storage=new Float32Array(x.memory.buffer,x.rule_ptr(),19);
    function apply(c,useFixed){storage.fill(0);storage.set(c);x.use_rule(useFixed?1:0)}
    try{
      apply(coeff,fixed);
      // Independent truth-table referee over every 9-bit neighborhood. Never used to select inference output.
      for(let mask=0;mask<512;mask++){
        const center=mask&1;
        let count=0;for(let i=1;i<=8;i++)count+=(mask>>i)&1;
        const expected=(center?r.v:r.b).has(count)?1:0;
        assert(x.neighborhood(mask)===expected,`Rule network refused at neighborhood ${mask}.`)
      }
      this.rule={name:r.name,coefficients:coeff,fixed,checked:512};
      return {...this.rule};
    }catch(e){if(old)apply(old.coefficients,old.fixed);else this.rule=null;throw e}
  }
  infer(board,attached,notify=()=>{}){
    validateBoard(board);assert(this.rule,'No admitted rule.');
    const x=this.x;
    const ids=[19,...[...board].map(b=>b==='1'?33:32),45]; // fixed, checked token ABI, not free text parser
    if(attached){
      for(let i=0;i<N;i++)assert(x.read_board_cell(i,ids[i+1])===1,'Embedding reader refused.');
      assert(x.compute_board()===1,'Neural component did not return binary cells.');
    }
    const answer=new Float32Array(x.memory.buffer,x.answer_ptr(),N);
    x.reset_seq();let emitted=[],minMargin=Infinity,maxNorm=0,t0=performance.now();
    for(const id of ids)assert(x.forward(id)===1,'Model refused a prefix token.');
    const stat=new Float32Array(x.memory.buffer,x.status_ptr(),4);
    for(let i=0;i<N;i++){
      const direction=attached?answer[i]:-1;
      const token=x.emit(direction);
      assert(token>=0,`Model forward refused at cell ${i+1} (status ${token}).`);
      assert(Number.isFinite(stat[1])&&Number.isFinite(stat[0]),'Nonfinite model output.');
      minMargin=Math.min(minMargin,stat[1]);maxNorm=Math.max(maxNorm,stat[0]);
      emitted.push(token);
      if(attached){
        // Compare the actual model argmax to the published neural component's requested binary token;
        // refuse instead of substituting the component value if they disagree.
        assert(token===32+direction&&stat[1]>0,'Attached model did not emit the requested cell; no board was substituted.');
      }
      notify(i+1);
      if(i+1<N)assert(x.forward(token)===1,'Model refused an emitted token.');
    }
    return {tokenIds:emitted,board:emitted.map(x=>x===32?'0':x===33?'1':'?').join(''),
      elapsedMs:performance.now()-t0,minMargin,maxNorm,rule:this.rule.name,attached};
  }
}
