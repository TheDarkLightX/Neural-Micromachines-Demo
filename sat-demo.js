(function(){
  "use strict";
  const S=window.SatSpec, D=window.SatReplays;
  if(!S||!D)throw Error("Missing public finite specification or replay records");
  const $=id=>document.getElementById(id);
  const editor=$("editor"), error=$("editor-error"), wireError=$("wire-error"), input=$("wire-input");
  const records=D.recordedCases, byWire=new Map(records.map(r=>[r.wire,r]));
  const controls=[];let activeFilter="all", current=null, runtime=null, busy=false;
  function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
  function showError(node,msg){node.textContent=msg||"";node.hidden=!msg;}
  function makeEditor(){
    for(let i=0;i<3;i++){
      const row=document.createElement("tr"),th=el("th","C"+(i+1));th.scope="row";row.append(th);
      const selects=[];
      for(let j=0;j<4;j++){
        const cell=el("td"),select=document.createElement("select");
        select.id="c"+i+"-v"+j;select.setAttribute("aria-label","Clause "+(i+1)+", "+S.variables[j]+" polarity");
        for(const [v,label] of [["0","—"],["+","+"] ,["-","−"]]){
          const opt=el("option",label);opt.value=v;select.appendChild(opt);
        }
        select.addEventListener("change",()=>{showError(wireError,"");update();});cell.appendChild(select);row.appendChild(cell);selects.push(select);
      }
      const count=el("td","0/3");count.id="count-"+i;row.appendChild(count);editor.appendChild(row);controls.push(selects);
    }
  }
  function setWire(wire){
    const check=S.validateWire(wire);if(!check.ok){showError(wireError,check.error);return;}
    const states=S.statesFromWire(wire);
    controls.forEach((row,i)=>row.forEach((node,j)=>node.value=states[i][j]));
    showError(wireError,"");update();
  }
  function filterRecords(){
    const list=$("replay-list");list.replaceChildren();
    for(const r of records){
      const isSat=r.reference[0]==="1",kind=isSat?"SAT":"UNSAT";
      if(activeFilter!=="all"&&activeFilter!==kind)continue;
      const button=el("button",undefined,"replay-case");
      button.type="button";button.dataset.wire=r.wire;
      const selected=current&&current.wire===r.wire;
      button.classList.toggle("selected",!!selected);button.setAttribute("aria-pressed",String(!!selected));
      button.setAttribute("aria-label","Load recorded case "+r.id+", "+kind);
      button.append(el("span","Case "+String(r.id).padStart(2,"0")),el("span",kind,"class"+(isSat?"":" unsat")));
      button.addEventListener("click",()=>setWire(r.wire));list.appendChild(button);
    }
  }
  function updateSelection(){
    $("replay-list").querySelectorAll("button").forEach(b=>{
      const yes=!!(current&&b.dataset.wire===current.wire);b.classList.toggle("selected",yes);b.setAttribute("aria-pressed",String(yes));
    });
  }
  function renderReference(result){
    const box=$("ref-output"),grid=$("assignment-grid"),tbody=$("truth-rows");box.replaceChildren();grid.replaceChildren();tbody.replaceChildren();
    box.classList.toggle("unsat",result&&result.ok&&!result.satisfiable);
    if(!result||!result.ok){
      box.append(el("div","Invalid formula","ref-status"));$("ref-explain").textContent="Resolve the clause error to evaluate the formula.";return;
    }
    const bits=el("div",undefined,"bit-output");bits.append(el("span",result.answer[0]),document.createTextNode(result.answer.slice(1)));
    bits.setAttribute("aria-label","Output bits "+result.answer);
    const status=el("div",result.satisfiable?"SATISFIABLE":"UNSATISFIABLE","ref-status");
    status.appendChild(el("small",result.satisfiable?"First witness: "+result.witness:"No satisfying assignment"));
    box.append(bits,status);
    const n=result.rows.filter(x=>x.satisfies).length;
    $("ref-explain").textContent=result.satisfiable?("There "+(n===1?"is one satisfying assignment.":"are "+n+" satisfying assignments.")+" "+result.witness+" is the first in ascending binary order."):"Every one of the 16 assignments fails at least one clause. The answer flag is zero.";
    for(const row of result.rows){
      const chosen=row.satisfies&&row.assignment===result.witness;
      const node=el("div",undefined,"assignment"+(row.satisfies?" satisfying":"")+(chosen?" chosen":""));
      node.append(el("span",row.assignment,"assignment-code"),el("small",chosen?"FIRST":row.satisfies?"SAT":"fail"));
      node.title="C1 "+(row.clauseResults[0]?"true":"false")+" · C2 "+(row.clauseResults[1]?"true":"false")+" · C3 "+(row.clauseResults[2]?"true":"false");
      grid.appendChild(node);
      const tr=el("tr",undefined,chosen?"first":"");tr.append(el("td",row.assignment,"mono"));
      for(const c of row.clauseResults)tr.append(el("td",c?"true":"false",c?"col-good":"col-bad"));
      tr.append(el("td",chosen?"FIRST":row.satisfies?"SAT":"fail",row.satisfies?"col-good":"col-bad"));tbody.appendChild(tr);
    }
  }
  function verdict(node,actual,expected){
    const exact=actual===expected;
    node.textContent=exact?"Exact recorded match":"Recorded mismatch";
    node.className="verdict "+(exact?"good":"bad");
  }
  function renderReplay(result){
    const message=$("replay-message"),out=$("recorded-outcomes"),details=$("recorded-details");
    const record=result&&result.ok?byWire.get(result.wire):null;
    if(!record){
      message.textContent=result&&result.ok?"This exact ordered formula was not one of the 64 recorded model inputs. The reference above is computed now. No model result is invented for new inputs.":"Enter a legal formula to look for an exact replay.";
      out.hidden=true;details.hidden=true;return;
    }
    out.hidden=false;details.hidden=false;message.textContent="Recorded case "+String(record.id).padStart(2,"0")+" · exact input match · "+(record.reference[0]==="1"?"SAT":"UNSAT")+". The results below are replayed observations, not fresh model inference.";
    $("plain-output").textContent=record.plain;
    $("attached-output").textContent=record.attached;
    $("matching-reference").textContent=result.answer;
    verdict($("plain-verdict"),record.plain,result.answer);
    verdict($("attached-verdict"),record.attached,result.answer);
    $("plain-ids").textContent=JSON.stringify(record.plainTokenIds);
    $("attached-ids").textContent=JSON.stringify(record.attachedTokenIds);
  }
  function update(){
    const states=controls.map(row=>row.map(s=>s.value));
    states.forEach((row,i)=>{
      row.forEach((v,j)=>controls[i][j].dataset.state=v);
      const cnt=row.filter(v=>v!=="0").length,count=$("count-"+i);count.textContent=cnt+"/3";count.classList.toggle("count-over",cnt>3);
    });
    const wire=S.wireFromStates(states);input.value="#"+wire+"=";
    const result=S.evaluate(wire);current=result;
    showError(error,result.ok?"":result.error);
    $("formula").textContent=result.ok?result.formula:"Invalid clause selection";
    renderReference(result);renderReplay(result);updateSelection();
    $("live-run").disabled=!result.ok||busy;
    if(!busy)$("live-result").hidden=true;
  }
  function loadPrompt(){
    const parsed=S.parsePrompt(input.value);
    if(!parsed.ok){showError(wireError,parsed.error);return;}
    setWire(parsed.wire);
  }
  // Optional integration point for a separately qualified, fixed-purpose SAT host/runtime.
  // No generic token steering API and no fabricated inference. The page remains replay-only unless a verified runtime is attached.
  function attachQualifiedRuntime(api){
    if(!api||typeof api.runSAT!=="function"||!api.qualification||api.qualification.actualBrowserSAT!==true||
       api.qualification.revision!==D.revision)throw Error("Fixed actual-browser SAT qualification required");
    runtime=api;
    $("live-run").hidden=false;$("live-run").disabled=!(current&&current.ok)||busy;
    $("live-note").textContent="The separately checked browser host is available. Run the fixed SAT protocol explicitly for this formula. Recorded results remain separate.";
  }
  async function runLive(){
    if(!runtime||!current||!current.ok||busy)return;
    const query=current.wire;busy=true;$("live-run").disabled=true;$("live-result").hidden=false;$("live-result").textContent="Running the pinned frozen model in this browser…";
    try{
      const result=await runtime.runSAT(query);
      const decoded=result&&Array.isArray(result.generatedTokenIds)?result.generatedTokenIds.map(v=>v===32?"0":v===33?"1":"?").join(""):"";
      if(!result||result.kind!=="actual-frozen-host"||result.source!=="actual-host"||result.revision!==D.revision||!(/^[01]{5}$/).test(decoded)||decoded!==result.text)throw Error("No qualified raw actual model output received.");
      const reference=S.evaluate(query).answer,p=$("live-result");p.replaceChildren();
      p.append(el("b","LIVE · ACTUAL MODEL HOST"),el("div","#"+query+"=","mono"),el("pre",decoded,"bit-output"),el("div",decoded===reference?"Matches the reference.":"Does not match the reference.","verdict "+(decoded===reference?"good":"bad")));
      if(Array.isArray(result.plainTokenIds)){
        const plain=result.plainTokenIds.map(v=>v===32?"0":v===33?"1":"?").join("");
        p.append(el("p","Live frozen host alone: "+plain+" (raw nonbinary tokens shown as ?)"));
      }
      if(Number.isFinite(result.elapsedMs))p.append(el("p","Live attached "+(result.elapsedMs/1000).toFixed(2)+" s"+(Number.isFinite(result.plainElapsedMs)?" · live plain "+(result.plainElapsedMs/1000).toFixed(2)+" s":"")+"."));
      if(result.modelWeightsUnchanged)p.append(el("p","Expanded frozen model parameter fingerprint unchanged."));
      window.dispatchEvent(new CustomEvent("sat-live-result",{detail:{wire:query,result}}));
      if(current.wire!==query)p.append(el("p","This result belongs to the previous formula; the editor has since changed."));
    }catch(e){
      $("live-result").textContent="Live inference did not complete: "+String(e.message||e)+". Recorded results and the ordinary reference are still available. No model answer was substituted.";
    }finally{busy=false;$("live-run").disabled=!(current&&current.ok);}
  }
  makeEditor();
  $("checkpoint").textContent=D.model+" · revision "+D.revision;
  $("footer-revision").textContent=D.revision;
  $("load-wire").addEventListener("click",loadPrompt);
  input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();loadPrompt();}});
  $("set-sat").addEventListener("click",()=>setWire(records.find(r=>r.reference[0]==="1").wire));
  $("set-unsat").addEventListener("click",()=>setWire(records.find(r=>r.reference[0]==="0").wire));
  $("clear-formula").addEventListener("click",()=>setWire("0".repeat(24)));
  $("live-run").addEventListener("click",runLive);
  document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{
    activeFilter=b.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(other=>{const yes=other===b;other.classList.toggle("active",yes);other.setAttribute("aria-pressed",String(yes));});
    filterRecords();
  }));
  window.SatDemo=Object.freeze({attachQualifiedRuntime});
  filterRecords();setWire(records[0].wire);
})();
