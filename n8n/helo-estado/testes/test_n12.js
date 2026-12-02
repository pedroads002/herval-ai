const {run}=require('./harness');
const NOW='2026-12-01T20:00:00-03:00';
const slot=(d,h,dow)=>({iso:`${d}T${h}:00-03:00`,data:d,hora:h,dia_semana:dow,rotulo:`${dow}, ${d.slice(8,10)}/${d.slice(5,7)}, às ${Number(h.slice(0,2))}h${h.slice(3)==='00'?'':h.slice(3)}`});
const livres=[slot('2026-12-02','09:30','quarta'),slot('2026-12-02','17:00','quarta'),slot('2026-12-04','16:00','sexta'),slot('2026-12-08','16:30','terça')];
let falhas=0;
function t(nome,saida,over={},quer={}){
  const nodes={'Montar situação e detectar escolha':{livres,oferecidos_validos:[],agenda_ok:true,tem_ativo:false,lead_id:551,...over},'Ler estado da conversa':over.estado||{}};
  const r=run('../guarda-de-horarios-e-ficha.js',NOW,nodes,{output:saida})[0].json;
  let ok=true,why=[];
  if('bloqueia' in quer && r.guarda_bloqueou!==quer.bloqueia){ok=false;why.push('bloqueou='+r.guarda_bloqueou);}
  if(quer.contem&&!r.output.includes(quer.contem)){ok=false;why.push('texto='+r.output.slice(0,80));}
  if(quer.oferta&&JSON.stringify(JSON.parse(r.estado_novo.horarios).map(h=>h.hora))!==JSON.stringify(quer.oferta)){ok=false;why.push('oferta='+r.estado_novo.horarios);}
  if(quer.situacao&&r.estado_novo.situacao!==quer.situacao){ok=false;why.push('situacao='+r.estado_novo.situacao);}
  if(!ok)falhas++;
  console.log((ok?'OK  ':'FALHA')+' | '+nome+(ok?'':' -> '+why.join(' ; ')));
  return r;
}
t('oferta válida (2 da lista)','Tenho quarta, 02/12, às 9h30 ou sexta, 04/12, às 16h.\n\nQual encaixa melhor na sua rotina?',{},{bloqueia:false,oferta:['09:30','16:00'],situacao:'oferecido'});
t('oferta válida sem data (dia+hora)','Consigo na sexta às 16h, serve?',{},{bloqueia:false,oferta:['16:00']});
t('data inventada (sábado 05/12)','Tenho sábado, 05/12, às 10h.',{},{bloqueia:true,contem:'Tenho quarta, 02/12, às 9h30'});
t('hora fora da lista (quarta 02/12 às 15h)','Tenho quarta, 02/12, às 15h ou sexta, 04/12, às 16h.',{},{bloqueia:true});
t('par errado (data ok, hora de outro dia)','Tenho sexta, 04/12, às 9h30.',{},{bloqueia:true});
t('dia da semana inexistente','Pode ser na quinta às 16h?',{},{bloqueia:true});
t('expediente não conta como oferta','Atendemos das 9h30 às 18h, de segunda a sexta. Qual dia fica melhor?',{},{bloqueia:false});
t('"10 minutinhos de antecedência" não conta','Chegue com 10 minutinhos de antecedência.',{},{bloqueia:false});
t('sem data/hora: passa','Entendo, Ana. Me conta o que mais te incomoda?',{},{bloqueia:false,situacao:'nenhum'});
t('SILENCIO_TOTAL passa e marca agendado','SILENCIO_TOTAL',{},{bloqueia:false,situacao:'agendado'});
t('agenda fora do ar: qualquer horário bloqueia','Tenho quarta, 02/12, às 9h30.',{agenda_ok:false,livres:[]},{bloqueia:true,contem:'qual dia da semana'});
t('agenda fora, mas reafirma oferta já feita','Mantenho sexta, 04/12, às 16h para você?',{agenda_ok:false,livres:[],oferecidos_validos:[livres[2]]},{bloqueia:false});
t('com consulta ativa: não interfere','Sua consulta é quinta, 03/12, às 15h30.',{tem_ativo:true},{bloqueia:false,situacao:'agendado'});
t('endereço → registra ação','Ficamos na Rua Mediterrâneo, 290, Sala 111.',{},{bloqueia:false});
const e=t('endereço+cortesia → acoes','Nesta semana é cortesia. Ficamos na Rua Mediterrâneo, 290.',{},{});
console.log('   acoes:',e.estado_novo.acoes);

// --- anti-repetição ---
function r(nome,saida,lead,ia,quer,over={}){
  const nodes={'Montar situação e detectar escolha':{livres,oferecidos_validos:[],agenda_ok:true,tem_ativo:false,lead_id:551,...over},'Ler estado da conversa':{ultimas_ia:ia,...(over.estado||{})},'Mensagem Completa':{mensagem_completa:lead}};
  const x=run('../guarda-de-horarios-e-ficha.js',NOW,nodes,{output:saida})[0].json;
  const ok=(x.repeticao_barrada||'')===quer && (!quer || (x.output==='SILENCIO_TOTAL' && x.estado_novo.barrada===true && x.estado_novo.aviso));
  if(!ok)falhas++;
  console.log((ok?'OK  ':'FALHA')+' | '+nome+(ok?'':' -> repeticao='+x.repeticao_barrada+' out='+x.output.slice(0,50)));
  return x;
}
const conf='Só para eu deixar tudo certinho: quinta-feira, 03/12, às 16h, correto?';
r('Maria: "Obrigada" depois de confirmação → barra','Obrigada, Maria. Só para eu deixar tudo certinho: quinta-feira, 03/12, às 16h, correto?','Obrigada',[conf],'confirmacao_repetida',{livres:[slot('2026-12-03','16:00','quinta')]});
r('Cristiane: "Sim" depois de confirmação → barra','Cristiane, só me confirma mais uma vez: terça-feira, 01/12, às 9h30, certo?','Sim',['Cristiane, só para eu deixar tudo certinho: terça-feira, 01/12, às 9h30, correto?'],'confirmacao_repetida',{tem_ativo:true});
r('primeira confirmação (antes era oferta) → passa','Entendo. Só para eu deixar tudo certinho: sexta, 04/12, às 16h, correto?','Sim',['Tenho sexta, 04/12, às 16h ou quarta, 02/12, às 9h30. Qual encaixa melhor?'],'');
r('pediu endereço → passa mesmo repetindo','Ficamos na Rua Mediterrâneo, 290, Edifício Mediterrâneo - Sala 111.','Me passe o endereço',['Ficamos na Rua Mediterrâneo, 290, Edifício Mediterrâneo - Sala 111.'],'');
r('mensagem quase igual à última, sem pergunta → barra','Combinado, Ana. Fico no aguardo de vocês, e qualquer dúvida é só me chamar.','blz',['Combinado, Ana. Fico no aguardo de vocês e qualquer dúvida é só me chamar.'],'mensagem_repetida');
r('resposta diferente → passa','Que bom, Ana. Me conta o que mais te incomoda hoje?','oi',['Combinado, Ana. Fico no aguardo de vocês.'],'');
r('sem histórico → passa','Só para eu deixar tudo certinho: sexta, 04/12, às 16h, correto?','Sim',[],'');
const bx=r('ficha não vira "agendado" ao barrar','Obrigada, Maria. Só para eu deixar tudo certinho: quinta-feira, 03/12, às 16h, correto?','Obrigada',[conf],'confirmacao_repetida',{estado:{situacao_agendamento:'oferecido'},livres:[slot('2026-12-03','16:00','quinta')]});
if(bx.estado_novo.situacao!=='oferecido'){falhas++;console.log('FALHA | situação mudou para '+bx.estado_novo.situacao);}


// --- duas opções em dias diferentes ---
{
  const lv=[slot('2026-12-15','10:00','terça'),slot('2026-12-15','10:30','terça'),slot('2026-12-15','11:00','terça'),slot('2026-12-15','15:00','terça'),slot('2026-12-16','15:00','quarta'),slot('2026-12-17','11:00','quinta')];
  const rodar=(saida,livres2)=>run('../guarda-de-horarios-e-ficha.js',NOW,{'Montar situação e detectar escolha':{livres:livres2||lv,oferecidos_validos:[],agenda_ok:true,tem_ativo:false,lead_id:573},'Ler estado da conversa':{},'Mensagem Completa':{mensagem_completa:'manhã'}},{output:saida})[0].json;
  const chk=(nome,ok,x)=>{ if(!ok){falhas++;console.log('FALHA | '+nome+' -> '+x.output.replace(/\n/g,' / '));}else console.log('OK   | '+nome); };
  let x=rodar('Entendo, Eni.\n\nNa terça, tenho 10h, 10h30 ou 11h. Qual desses encaixa melhor na sua rotina?');
  chk('3 horários no mesmo dia -> 2 datas diferentes, manhã preferida', x.limitou_opcoes===true&&x.output.startsWith('Entendo, Eni.')&&x.output.includes('terça, 15/12, às 10h ou quinta, 17/12, às 11h')&&JSON.parse(x.estado_novo.horarios).length===2, x);
  x=rodar('Tenho terça, 15/12, às 10h ou terça, 15/12, às 11h. Qual encaixa melhor?');
  chk('2 horários no mesmo dia -> segunda opção vira outro dia', x.limitou_opcoes===true&&x.output.includes('terça, 15/12, às 10h ou quinta, 17/12, às 11h'), x);
  x=rodar('Tenho terça, 15/12, às 10h ou quarta, 16/12, às 15h. Qual encaixa melhor?');
  chk('2 datas diferentes passam intactas', !x.limitou_opcoes&&x.output.startsWith('Tenho terça, 15/12, às 10h ou quarta'), x);
  x=rodar('Tenho terça, 15/12, às 10h, terça, 15/12, às 11h ou quarta, 16/12, às 15h.');
  chk('3 horários, 2 dias -> mais próximo + o mais próximo de outro dia', x.limitou_opcoes===true&&x.output.includes('terça, 15/12, às 10h ou quarta, 16/12, às 15h')&&!x.output.includes('às 11h'), x);
  x=rodar('Tenho terça, 15/12, às 10h ou terça, 15/12, às 11h.',[slot('2026-12-15','10:00','terça'),slot('2026-12-15','11:00','terça')]);
  chk('só existe um dia livre: mantém os dois horários do dia', x.limitou_opcoes===true&&x.output.includes('terça, 15/12, às 10h ou terça, 15/12, às 11h'), x);
  x=rodar('Tenho terça, 15/12, às 10h.');
  chk('uma opção só passa intacta', !x.limitou_opcoes, x);
}
console.log(falhas?('\nFALHAS: '+falhas):'\nTODOS OK');
