import {LocalNeuralLife,MODEL,fetchBuffer} from './life-runtime.mjs';
let machine=null,busy=false;
const send=(kind,extra={})=>postMessage({kind,...extra});
self.onmessage=async ({data})=>{
  if(busy){send('error',{id:data.id,message:'A model request is already running.'});return}
  busy=true;
  try{
    if(data.kind==='load'){
      if(machine)throw Error('The model is already loaded.');
      send('progress',{id:data.id,text:'Downloading 257 MiB public model checkpoint.'});
      let checkpoint=await fetchBuffer(MODEL.url,(got,total)=>send('download',{id:data.id,got,total}));
      const [wasm,protocol]=await Promise.all([fetchBuffer('./neural-life.wasm'),fetchBuffer('./life-protocol.f32')]);
      machine=await LocalNeuralLife.load(checkpoint,wasm,protocol,text=>send('progress',{id:data.id,text}));
      checkpoint=null;send('ready',{id:data.id,rule:machine.rule});
    }else{
      if(!machine)throw Error('Load the model first.');
      if(data.kind==='rule')send('rule',{id:data.id,rule:machine.installRule(data.rule,!!data.fixed)});
      else if(data.kind==='infer'){
        const attached=machine.infer(data.board,true,n=>send('token',{id:data.id,arm:'attached',n}));
        const plain=data.compare?machine.infer(data.board,false,n=>send('token',{id:data.id,arm:'plain',n})):null;
        send('result',{id:data.id,attached,plain});
      }else throw Error('Unknown operation.');
    }
  }catch(e){send('error',{id:data.id,message:String(e.message||e)})}
  finally{busy=false}
};
