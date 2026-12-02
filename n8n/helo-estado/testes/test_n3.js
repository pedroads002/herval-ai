const {run}=require('./harness');
const NOW='2026-12-01T20:00:00-03:00';
const slot=(d,h,dow)=>({iso:`${d}T${h}:00-03:00`,data:d,hora:h,dia_semana:dow,rotulo:`${dow}, ${d.slice(8,10)}/${d.slice(5,7)}, às ${Number(h.slice(0,2))}h${h.slice(3)==='00'?'':h.slice(3)}`});
const livres=[slot('2026-12-02','09:30','quarta'),slot('2026-12-02','17:00','quarta'),slot('2026-12-04','16:00','sexta'),slot('2026-12-08','16:30','terça')];
function caso(nome, msg, estado, extra={}){
  const nodes={'Contexto e Travas':{lead_id:551},'Ler estado da conversa':estado,'Consultar agenda (passo fixo)':extra.consulta||{sucesso:true,horarios_livres:livres},'Mensagem Completa':{mensagem_completa:msg}};
  const r=run('../montar-situacao-e-detectar-escolha.js',NOW,nodes,{})[0].json;
  return {nome,escolheu:r.escolheu,escolha:r.escolha&&r.escolha.rotulo,r};
}
const oferta2={situacao_agendamento:'oferecido',horarios_oferecidos:[livres[1],livres[3]],oferecido_em:'2026-12-01T22:30:00Z'};
const oferta1={situacao_agendamento:'oferecido',horarios_oferecidos:[livres[2]],oferecido_em:'2026-12-01T22:30:00Z'};
let falhas=0;
function esperar(c,quer){ const ok=(c.escolha||null)===quer; if(!ok)falhas++; console.log((ok?'OK  ':'FALHA')+' | '+c.nome+' -> '+(c.escolha||'(Helô decide)')+(ok?'':'   [esperado: '+quer+']')); }
esperar(caso('"Quarta 17:00" c/ 2 ofertas','Quarta 17:00',oferta2),'quarta, 02/12, às 17h');
esperar(caso('"a de terça" c/ 2 ofertas','a de terça',oferta2),'terça, 08/12, às 16h30');
esperar(caso('"as 16h30"','as 16h30',oferta2),'terça, 08/12, às 16h30');
esperar(caso('"dia 8"','pode ser dia 8',oferta2),'terça, 08/12, às 16h30');
esperar(caso('"a primeira"','a primeira',oferta2),'quarta, 02/12, às 17h');
esperar(caso('"a segunda opção" (não é segunda-feira)','a segunda opção',oferta2),'terça, 08/12, às 16h30');
esperar(caso('"a outra"','a outra',oferta2),'terça, 08/12, às 16h30');
esperar(caso('"Sim" c/ 2 ofertas (ambíguo)','Sim',oferta2),null);
esperar(caso('"Sim" c/ 1 oferta','Sim',oferta1),'sexta, 04/12, às 16h');
esperar(caso('"Confirmado" c/ 1 oferta','Confirmado',oferta1),'sexta, 04/12, às 16h');
esperar(caso('"pode ser" c/ 1','pode ser',oferta1),'sexta, 04/12, às 16h');
esperar(caso('"Sim\\nMe passe o endereço"','Sim\nMe passe o endereço',oferta1),null);
esperar(caso('"Vc mim manda o endereço"','Vc mim manda o endereço',oferta1),null);
esperar(caso('"Obrigada" não é escolha','Obrigada',oferta1),null);
esperar(caso('"Avaliação e gratuita"','Avaliação e gratuita',oferta1),null);
esperar(caso('"sim, mas só depois das 18h"','sim, mas só depois das 18h',oferta1),null);
esperar(caso('"não posso quarta"','não posso quarta',oferta2),null);
esperar(caso('pergunta com ?','Quarta 17:00?',oferta2),null);
esperar(caso('horário não oferecido','as 10h',oferta2),null);
esperar(caso('"quinta" não oferecida','quinta',oferta2),null);
esperar(caso('sem oferta registrada','Sim',{situacao_agendamento:'nenhum'}),null);
esperar(caso('oferta velha (5 dias)','Sim',{...oferta1,oferecido_em:'2026-11-26T12:00:00Z'}),null);
esperar(caso('slot sumiu da agenda','Sim',{...oferta1}, {consulta:{sucesso:true,horarios_livres:livres.filter(l=>l.hora!=='16:00')}}),null);
esperar(caso('lead JÁ com consulta ativa','Sim',{...oferta1,agendamento_ativo:{id:9,data_consulta:'2026-12-03',hora_consulta:'15:30:00',status:'Agendada'}}),null);
esperar(caso('agenda fora do ar mas oferta guardada','Sim',oferta1,{consulta:{error:{message:'x'}}}),'sexta, 04/12, às 16h');
// texto do prompt
const t=caso('texto','oi',{situacao_agendamento:'oferecido',horarios_oferecidos:[livres[1],livres[3]],oferecido_em:'2026-12-01T22:30:00Z',acoes:{endereco_enviado:'x',cortesia_explicada:'y'},ultima_resposta:'Qual encaixa melhor na sua rotina?'}).r.estado_texto;
console.log('\n--- prompt (com ofertas) ---\n'+t);
console.log('\n--- prompt (agenda fora) ---\n'+caso('x','oi',{},{consulta:{error:{message:'x'}}}).r.estado_texto);

const extra=[['"outro dia"','pode ser outro dia',oferta2],['"outra data"','outra data',oferta2]];
extra.forEach(([n,m,e])=>{const c=caso(n,m,e); console.log((c.escolha?'FALHA':'OK  ')+' | '+n+' -> '+(c.escolha||'(Helô decide)'));});

// --- memória aprovada entra no estado_texto ---
{
  const mem=[{tipo:'boa_pratica',titulo:'T1',texto:'texto geral',exemplo:'ex 1',clinica:null},{tipo:'erro_a_evitar',titulo:'E1',texto:'erro geral',exemplo:null,clinica:null},{tipo:'fato_clinica',titulo:'F1',texto:'fato da clinica',exemplo:null,clinica:39}];
  const a=caso('com memória','oi',{memoria:mem}).r.estado_texto;
  const b=caso('sem memória','oi',{}).r.estado_texto;
  const ok=a.includes('BOAS PRÁTICAS COMPROVADAS')&&a.includes('- T1: texto geral Exemplo: ex 1')&&a.includes('NÃO REPITA')&&a.includes('APRENDIZADOS DESTA CLÍNICA')&&a.includes('- F1: fato da clinica')&&!b.includes('MEMÓRIA APROVADA');
  if(!ok){falhas++;console.log('FALHA | memória no estado_texto\n'+a.slice(-600));}else console.log('OK   | memória aprovada entra no estado_texto (e some quando vazia)');
}
console.log(falhas?('\nFALHAS: '+falhas):'\nTODOS OK');
