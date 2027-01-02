import {LiveTicTacToe,MODEL,fetchExact} from './tictactoe-live-runtime.mjs';
import {REMOTE_RELEASE} from './tictactoe-live-config.mjs';
let machine=null,busy=false;
function send(kind,msg={}){self.postMessage({kind,...msg});}
const progress=text=>send('progress',{text});
self.onmessage=async({data})=>{
  if(busy){send('error',{text:'The model is already working.'});return}
  busy=true;
  try{
    if(data.kind==='load'){
      if(machine)throw Error('Unload the current model first.');
      let checkpoint;
      if(data.source==='local'){
        if(!(data.file instanceof File)||data.file.size!==MODEL.bytes)throw Error('Choose the exact 339,867,520-byte edited SafeTensors checkpoint.');
        progress('Reading your selected local file. Nothing is uploaded.');
        checkpoint=await data.file.arrayBuffer();
      }else if(data.source==='remote'){
        if(!REMOTE_RELEASE.enabled)throw Error('The remote model has not been released.');
        progress('Downloading only the opted-in edited model checkpoint.');
        checkpoint=await fetchExact(REMOTE_RELEASE.url,(loaded,total)=>send('download',{loaded,total}));
      }else throw Error('Unknown source.');
      const r=await fetch(new URL('./neural-tictactoe.wasm',import.meta.url),{credentials:'omit'});
      if(!r.ok)throw Error('The stock model runtime did not load.');
      let candidate=await LiveTicTacToe.load(checkpoint,await r.arrayBuffer(),progress);
      checkpoint=null; // Model is now bound in independent WASM memory.
      // Actual model evaluations, used only to check the local numerical runtime.
      // These four observed reference tokens are NOT used to select game moves.
      const tests=[['000000000',32],['000010000',32],['000000001',36],['222211110',63]];
      for(let i=0;i<tests.length;i++){
        progress(`Checking actual local inference: ${i+1} / ${tests.length}.`);
        const got=candidate.infer(tests[i][0]);
        if(got.token!==tests[i][1])throw Error('A numerical self-check disagreed with the qualified reference. No model move supplied.');
      }
      machine=candidate;send('ready',{tests:tests.length,sha256:MODEL.sha256});
    }else if(data.kind==='infer'){
      if(!machine)throw Error('Load the exact edited model first.');
      const r=machine.infer(data.board);send('move',r);
    }else throw Error('Unknown request.');
  }catch(e){
    if(data.kind==='load')machine=null;
    send('error',{text:e?.message||'The model could not run. No move was substituted.',during:data.kind});
  }finally{busy=false}
};
