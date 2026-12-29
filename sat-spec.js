/* Public independent finite specification. No model or private synthesis code. */
(function(root,factory){
  const spec=factory();
  if(typeof module==="object"&&module.exports)module.exports=spec;
  else root.SatSpec=spec;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const variables=Object.freeze(["x0","x1","x2","x3"]);
  const literalNames=Object.freeze(["x0","¬x0","x1","¬x1","x2","¬x2","x3","¬x3"]);
  function validateWire(wire){
    if(typeof wire!=="string"||!(/^[01]{24}$/).test(wire))return {ok:false,error:"Use exactly 24 binary literal indicators."};
    const clauses=Array.from({length:3},(_,i)=>wire.slice(i*8,i*8+8));
    for(let ci=0;ci<clauses.length;ci++){
      const c=clauses[ci];
      if(c.split("1").length-1>3)return {ok:false,error:"Clause "+(ci+1)+" has more than three literals."};
      for(let v=0;v<4;v++)if(c.slice(2*v,2*v+2)==="11")return {ok:false,error:"Clause "+(ci+1)+" contains both "+variables[v]+" and its negation."};
    }
    return {ok:true,clauses};
  }
  function parsePrompt(prompt){
    if(typeof prompt!=="string"||!(/^#[01]{24}=$/).test(prompt))return {ok:false,error:"The exact protocol is #, 24 binary indicators, then =."};
    const wire=prompt.slice(1,-1);return {...validateWire(wire),wire};
  }
  function wireFromStates(states){
    if(!Array.isArray(states)||states.length!==3||states.some(c=>!Array.isArray(c)||c.length!==4||c.some(s=>!["0","+","-"].includes(s))))throw Error("Expected three rows of four polarity choices.");
    return states.map(c=>c.map(s=>({0:"00","+":"10","-":"01"})[s]).join("")).join("");
  }
  function statesFromWire(wire){
    const v=validateWire(wire);if(!v.ok)throw Error(v.error);
    return v.clauses.map(c=>variables.map((_,j)=>({"00":"0","10":"+","01":"-"})[c.slice(j*2,j*2+2)]));
  }
  function clauseText(clause){
    const literals=literalNames.filter((_,i)=>clause[i]==="1");
    return literals.length?literals.join(" ∨ "):"⊥";
  }
  function formulaText(wire){
    const v=validateWire(wire);if(!v.ok)return "";
    return v.clauses.map(c=>"("+clauseText(c)+")").join(" ∧ ");
  }
  function evaluate(wire){
    const v=validateWire(wire);if(!v.ok)return v;
    let first=null;const rows=[];
    for(let rank=0;rank<16;rank++){
      const assignment=rank.toString(2).padStart(4,"0");
      const clauseResults=v.clauses.map(c=>{
        for(let j=0;j<4;j++)if(c[2*j+(assignment[j]==="1"?0:1)]==="1")return true;
        return false; // empty disjunction
      });
      const satisfies=clauseResults.every(Boolean);
      if(satisfies&&first===null)first=assignment;
      rows.push({rank,assignment,clauseResults,satisfies});
    }
    return {ok:true,wire,clauses:v.clauses,formula:formulaText(wire),satisfiable:first!==null,witness:first,answer:first===null?"00000":"1"+first,rows};
  }
  return Object.freeze({variables,literalNames,validateWire,parsePrompt,wireFromStates,statesFromWire,clauseText,formulaText,evaluate});
});
