import {$,h,s} from './dom.mjs';
import {MODEL} from './tictactoe-live-runtime.mjs';
import {REMOTE_RELEASE} from './tictactoe-live-config.mjs';
let worker=null,ready=false,busy=false,stopped=false,board='000000000',human='1',last=-1;
const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const gameStatus=$('game-status'),loadStatus=$('load-status'),file=$('checkpoint'),loadLocal=$('load-local'),loadRemote=$('load-remote'),unload=$('unload'),bar=$('load-progress');
const turn=()=>board.replace(/[^1]/g,'').length===board.replace(/[^2]/g,'').length?'1':'2';
const end=()=>{for(const p of '12')if(wins.some(line=>line.every(i=>board[i]===p)))return p;return board.includes('0')?null:'='};
$('model-hash').textContent=MODEL.sha256;
const buttons=Array.from({length:9},(_,i)=>h('button',{type:'button','aria-label':`Square ${i}, empty`,id:'cell-'+i,onclick:()=>play(i)},h('small',{},i)));
$('live-board').append(...buttons);
function mark(c){return c==='1'?s('svg',{class:'x',viewBox:'0 0 24 24','aria-hidden':true},s('path',{d:'M4 4l16 16M20 4L4 20'})):s('svg',{class:'o',viewBox:'0 0 24 24','aria-hidden':true},s('circle',{cx:12,cy:12,r:9}));}
function update(){
  const over=end();buttons.forEach((b,i)=>{b.disabled=!ready||busy||stopped||!!over||turn()!==human||board[i]!=='0';b.setAttribute('aria-label',`Square ${i}, ${board[i]==='0'?'empty':board[i]==='1'?'X':'O'}`);b.classList.toggle('last',last===i);b.replaceChildren(board[i]==='0'?h('small',{},i):mark(board[i]));});
  file.disabled=!!worker;loadLocal.disabled=!!worker||!file.files.length;loadRemote.disabled=!!worker||!REMOTE_RELEASE.enabled;unload.disabled=!worker;
  $('human-first').disabled=!ready||busy;$('model-first').disabled=!ready||busy;$('restart').disabled=!ready||busy;
  if(!ready)gameStatus.textContent='Load the model to play.';
  else if(stopped)gameStatus.textContent='Stopped: the model did not supply an admissible move.';
  else if(over)gameStatus.textContent=over==='='?'Draw. Nobody wins.':over===human?'You win.':'The model wins.';
  else gameStatus.textContent=busy?'The actual model is thinking…':'Your turn.';
}
function setLoad(text,error=false){loadStatus.textContent=text;loadStatus.classList.toggle('error',error);}
function clear(){
  worker?.terminate();worker=null;ready=false;busy=false;stopped=false;board='000000000';last=-1;
  bar.hidden=true;bar.removeAttribute('value');$('live-mode').textContent='Model not loaded';$('live-mode').classList.add('recorded');$('actual-token').textContent='No actual model output yet.';update();
}
function start(source){
  if(worker)return;
  if(source==='local'&&(!file.files[0]||file.files[0].size!==MODEL.bytes)){setLoad('Choose the exact 339,867,520-byte edited checkpoint.',true);return}
  if(source==='remote'&&!REMOTE_RELEASE.enabled)return;
  try{worker=new Worker(new URL('./tictactoe-live-worker.mjs',import.meta.url),{type:'module'});}catch(e){setLoad('This browser cannot start the neural worker.',true);return}
  const original=worker;busy=true;bar.hidden=false;bar.removeAttribute('value');setLoad('Preparing the model worker…');update();
  worker.addEventListener('message',({data:d})=>{
    if(worker!==original)return;
    if(d.kind==='progress'){bar.removeAttribute('value');setLoad(d.text);}
    else if(d.kind==='download'){bar.max=d.total;bar.value=d.loaded;setLoad(`Downloading: ${Math.floor(d.loaded/1048576)} / ${Math.round(d.total/1048576)} MiB`);}
    else if(d.kind==='ready'){ready=true;busy=false;bar.hidden=true;$('live-mode').textContent='Live: real model loaded on this device';$('live-mode').classList.remove('recorded');setLoad(`Exact checkpoint verified. ${d.tests}/${d.tests} actual model self-checks passed.`);newGame();}
    else if(d.kind==='move'){
      if(!ready||!busy||d.board!==board||!Number.isInteger(d.token)||d.token<32||d.token>40||board[d.token-32]!=='0'||!Number.isFinite(d.margin)||d.margin<=0){stopped=true;busy=false;$('actual-token').textContent='The model returned an inadmissible answer. No move was substituted.';update();return}
      const i=d.token-32;board=board.slice(0,i)+turn()+board.slice(i+1);last=i;busy=false;
      $('actual-token').textContent=`Actual token ${d.token} → cell ${i} · margin ${d.margin.toFixed(3)} · ${(d.elapsedMs/1000).toFixed(2)} s`;update();
    }else if(d.kind==='error'){
      if(d.during==='load'){const msg=d.text;clear();setLoad(msg,true)}
      else{stopped=true;busy=false;$('actual-token').textContent=d.text+' No move was substituted.';update();}
    }
  });
  worker.addEventListener('error',()=>{if(worker===original){clear();setLoad('The model worker stopped. Your device may not have enough free memory. No move was substituted.',true);}});
  worker.postMessage(source==='local'?{kind:'load',source,file:file.files[0]}:{kind:'load',source});
}
function reply(){if(!ready||!worker||end()||turn()===human)return;busy=true;update();worker.postMessage({kind:'infer',board});}
function play(i){if(!ready||busy||stopped||end()||turn()!==human||board[i]!=='0')return;board=board.slice(0,i)+human+board.slice(i+1);last=i;update();reply();}
function newGame(){if(!ready||busy)return;board='000000000';last=-1;stopped=false;$('actual-token').textContent='No actual model output yet.';update();reply();}
file.addEventListener('change',update);loadLocal.addEventListener('click',()=>start('local'));loadRemote.addEventListener('click',()=>start('remote'));unload.addEventListener('click',()=>{clear();setLoad('Model unloaded. Select the exact checkpoint again to play.');});$('restart').addEventListener('click',newGame);
for(const id of ['human-first','model-first'])$(id).addEventListener('change',e=>{human=e.target.value;newGame()});
if(REMOTE_RELEASE.enabled){
  $('remote-note').textContent='Explicit opt-in: this downloads the 324 MiB edited model from Hugging Face. The model runs on your device; no game input is uploaded.';
  // Make the authorized download the primary action when released, while
  // retaining a local-file option and the full disclosure before either click.
  const box=loadRemote.parentElement,label=box.querySelector('label');
  box.insertBefore($('remote-note'),label);box.insertBefore(loadRemote,label);
  loadRemote.classList.replace('quiet','primary');loadLocal.classList.replace('primary','quiet');
}
update();
