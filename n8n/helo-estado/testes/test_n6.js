const {run}=require('./harness');
const base={escolha:{rotulo:'sexta, 04/12, às 16h',iso:'2026-12-04T16:00:00-03:00'},lead_id:551,mensagem_lead:'Sim'};
const nodes={'Montar situação e detectar escolha':base,'Dados1':{Instance:'dr-geronimo',Telefone:'5511960854056@s.whatsapp.net'}};
const casos=[
 ['template enviado',{sucesso:true,agendamento_id:77,mensagem_pronta:'SILENCIO_TOTAL'},'enviado','agendado',false],
 ['criou, texto volta',{sucesso:true,agendamento_id:77,mensagem_pronta:'⏰ Agendamento Confirmado ...'},'texto','agendado',true],
 ['horário ocupado',{sucesso:false,operacao:'criar',motivo_tecnico:'horario ocupado',mensagem:'Esse horário acabou de ser ocupado...'},'recusa','nenhum',true],
 ['google criou, banco não',{sucesso:false,motivo_tecnico:'evento criado no Google mas nao gravado em agendamentos',mensagem:'Seu horário está reservado. A equipe vai confirmar...'},'recusa','agendado',true],
 ['erro do n8n (credencial)',{error:{message:'credential invalid'}},'erro','falhou',false],
 ['vazio',{},'erro','falhou',false],
];
let f=0;casos.forEach(([n,inp,tipo,sit,temTexto])=>{const r=run('../resultado-do-agendamento.js','2026-12-01T20:00:00-03:00',nodes,inp)[0].json;const ok=r.tipo===tipo&&r.situacao===sit&&r.tem_texto===temTexto;if(!ok)f++;console.log((ok?'OK  ':'FALHA')+' | '+n+' -> '+r.tipo+'/'+r.situacao+(r.memoria_ia?' | mem: '+r.memoria_ia.slice(0,60):''));});
console.log(f?'FALHAS '+f:'TODOS OK');
