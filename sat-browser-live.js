/* Optional public static page adapter. Model download begins only on load button click. */
(function(){
  "use strict";
  const status=document.getElementById("live-note"),container=document.getElementById("live-status");
  if(!status||!container||!window.SatDemo)return;
  const load=document.createElement("button");load.type="button";load.id="load-live-model";load.className="button secondary";
  load.textContent="Load model (~269 MB)";container.appendChild(load);
  status.textContent="Optional: download the pinned public model and run CPU WebAssembly inference locally. The page remains replay-only until actual model admission passes. A desktop device with ample available memory is recommended.";
  let worker=null,nextId=0,pending=new Map();
  const send=(kind,extra={})=>new Promise((resolve,reject)=>{
    const id=++nextId;pending.set(id,{resolve,reject});worker.postMessage({kind,id,...extra});
  });
  load.addEventListener("click",async()=>{
    load.disabled=true;status.textContent="Starting local model worker. No formula is uploaded.";
    try{
      worker=new Worker(new URL("sat-live-worker.mjs",document.baseURI),{type:"module"});
      worker.onmessage=e=>{
        const m=e.data;
        if(m.kind==="progress"){status.textContent=m.text;return;}
        const p=pending.get(m.id);if(!p)return;pending.delete(m.id);
        if(m.kind==="error"){p.reject(Error(m.error));return;}
        p.resolve(m.kind==="ready"?m.qualification:m.result);
      };
      worker.onerror=e=>{
        const msg=e.message||"Browser worker failed";for(const p of pending.values())p.reject(Error(msg));pending.clear();
        status.textContent="Live runtime unavailable: "+msg+". Recorded replay and reference still work.";
      };
      const qualification=await send("load");
      window.SatDemo.attachQualifiedRuntime({
        qualification,
        runSAT:wire=>send("infer",{wire})
      });
      status.textContent="Live browser host admitted: two actual SAT/UNSAT model outputs passed, "+qualification.inactiveLogitPositions+" same-history logit positions unchanged, frozen model fingerprint retained. Press Run frozen host for the current legal formula.";
      load.hidden=true;
      window.dispatchEvent(new CustomEvent("sat-live-admitted",{detail:qualification}));
    }catch(e){
      if(worker)worker.terminate();worker=null;pending.clear();
      status.textContent="Live model unavailable: "+(e.message||e)+". The reference and recorded replay are still available.";
      load.disabled=false;
    }
  });
})();
