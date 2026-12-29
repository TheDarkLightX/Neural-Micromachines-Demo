"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),fs=require("node:fs"),path=require("node:path");
const ROOT=__dirname,S=require(path.join(ROOT,"sat-spec.js")),C=require(path.join(ROOT,"sat-direct-circuit.js")),D=require(path.join(ROOT,"sat-replays.js"));
const t0=performance.now();
// Independent mask receiver: enumerate raw masks and assignments by integer indices.
const clauses=[];
for(let n=0;n<256;n++){
 let w=n.toString(2).padStart(8,"0");
 if([...w].reduce((s,b)=>s+Number(b),0)>3||[0,2,4,6].some(j=>w.slice(j,j+2)==="11"))continue;
 let mask=0;
 for(let a=0;a<16;a++){
   let ok=false;
   for(let j=0;j<4;j++)if((n>>(7-2*j))&1){if((a>>(3-j))&1)ok=true}
   for(let j=0;j<4;j++)if((n>>(6-2*j))&1){if(!((a>>(3-j))&1))ok=true}
   if(ok)mask|=1<<a;
 }
 clauses.push({w,mask});
}
assert.equal(clauses.length,65);assert.equal(C.coefficientCount,488);
let sat=0,unsat=0,rows=0;
for(const a of clauses)for(const b of clauses)for(const c of clauses){
 const wire=a.w+b.w+c.w,mask=a.mask&b.mask&c.mask;let expected="00000";
 if(mask){let least=0;while(!(mask>>least&1))least++;expected="1"+least.toString(2).padStart(4,"0");sat++}else unsat++;
 const ref=S.evaluate(wire);assert(ref.ok);assert.equal(ref.answer,expected);assert.equal(C.evaluate(wire),expected);rows++;
}
assert.deepEqual([rows,sat,unsat],[274625,260344,14281]);
for(const bad of ["","#0101=","0010".repeat(6),"#11111111"+"0".repeat(16)+"=","#11"+"0".repeat(22)+"=","#"+"10101010"+"0".repeat(16)+"="]){
 assert.equal(S.parsePrompt(bad).ok,false);
}
assert.equal(S.evaluate("0".repeat(24)).answer,"00000");
assert.equal(S.evaluate("01000000".repeat(3)).answer,"10000");
assert.deepEqual(S.statesFromWire(S.wireFromStates([["0","+","-","0"],["+","0","0","-"],["-","+","0","0"]])),[["0","+","-","0"],["+","0","0","-"],["-","+","0","0"]]);
let attached=0,plain=0,attachedSymbols=0,plainSymbols=0,satCount=0;
for(const record of D.recordedCases){
 const ref=S.evaluate(record.wire);assert(ref.ok);assert.equal(ref.answer,record.reference);
 const adjusted=record.attachedTokenIds.map(i=>i===32?"0":i===33?"1":"?").join("");
 assert.equal(adjusted,record.attached);assert.equal(record.attached,ref.answer);
 attached+=+(record.attached===ref.answer);plain+=+(record.plain===ref.answer);satCount+=+ref.satisfiable;
 attachedSymbols+=[...record.attached].filter((b,i)=>b===ref.answer[i]).length;
 // Count answer token IDs, not display string length.
 plainSymbols+=record.plainTokenIds.filter((n,i)=>n===32+Number(ref.answer[i])).length;
}
assert.deepEqual([D.recordedCases.length,satCount,attached,plain,attachedSymbols,plainSymbols],[64,32,64,32,320,265]);
assert.equal(new Set(D.recordedCases.map(r=>r.wire)).size,64);
console.log(JSON.stringify({verdict:"pass",clauses:65,formulas:rows,assignmentObligations:rows*16,sat,unsat,directCircuitCoefficients:C.coefficientCount,rawReplayCases:64,attachedExact:attached,plainExact:plain,attachedSymbols,plainSymbols,seconds:(performance.now()-t0)/1000}));
