/* PUBLIC fixed conventional direct circuit, not the private synthesized network.
   Only a legal bounded CNF wire enters this exact integer affine/ReLU computation. */
(function(root,factory){
  const api=factory(typeof module==="object"&&module.exports?require("./sat-spec.js"):root.SatSpec);
  if(typeof module==="object"&&module.exports)module.exports=api;else root.SatDirectCircuit=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(spec){
  "use strict";
  const relu=x=>Math.max(0,x);
  const assignments=Array.from({length:16},(_,i)=>Array.from(i.toString(2).padStart(4,"0"),Number));
  // Literal presence for each clause/assignment is a fixed affine row.
  const absence=Array.from({length:3},(_,c)=>assignments.map(a=>({b:1,terms:a.map((bit,j)=>[8*c+2*j+1-bit,-1])}))).flat();
  const allClauses=assignments.map((_,i)=>({b:1,terms:[[i,-1],[16+i,-1],[32+i,-1]]}));
  const first=assignments.map((_,i)=>({b:0,terms:[[i,1],...Array.from({length:i},(_,j)=>[j,-1])]}));
  const projections=[{b:0,terms:assignments.map((_,i)=>[i,1])},...Array.from({length:4},(_,j)=>({b:0,terms:assignments.flatMap((a,i)=>a[j]?[[i,1]]:[])}))];
  const stages=[absence,allClauses,first,projections];
  const coefficientCount=stages.flat().reduce((s,r)=>s+r.terms.length+(r.b!==0),0);
  function apply(layer,x,activation){
    return layer.map(r=>{let t=r.b;for(const [i,w] of r.terms)t+=w*x[i];return activation?relu(t):t;});
  }
  function evaluate(wire){
    const v=spec.validateWire(wire);if(!v.ok)throw Error(v.error);
    let x=Array.from(wire,Number);
    // Exact local numerical computation. The finite reference oracle is never consulted here.
    for(let i=0;i<stages.length;i++)x=apply(stages[i],x,i!==stages.length-1);
    if(x.length!==5||x.some(b=>b!==0&&b!==1))throw Error("Invalid numerical circuit output");
    return x.join("");
  }
  return Object.freeze({evaluate,coefficientCount});
});
