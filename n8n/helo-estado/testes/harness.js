const { DateTime, Settings } = require('luxon');
const fs=require('fs');
exports.run=function(file, nowIso, nodes, input){
  const fixo=new Date(nowIso).getTime(); Settings.now=()=>fixo;
  const code=fs.readFileSync(require('path').resolve(__dirname,file),'utf8');
  const $=(n)=>({first:()=>{ if(!(n in nodes)) throw new Error("Node '"+n+"' hasn't been executed"); return {json:nodes[n]}; }});
  const $input={first:()=>({json:input}), all:()=>[{json:input}]};
  const fn=new Function('$','$input','DateTime','Date',"return (()=>{"+code+"})();"); // code uses top-level return
  return fn($,$input,DateTime,Date);
};
