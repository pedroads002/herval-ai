const { DateTime, Settings } = require('luxon');
const fs=require('fs');
const code=fs.readFileSync('../agenda-resposta-para-a-ia.js','utf8');
function run(nowIso, eventos, clinicaOver={}){
  const fixo = new Date(nowIso).getTime(); Settings.now = () => fixo;
  const clinica=Object.assign({agenda_dias_semana:[1,2,3,4,5],agenda_hora_inicio:'09:30:00',agenda_hora_fim:'18:00:00',agenda_intervalo_inicio:'12:00:00',agenda_intervalo_fim:'13:00:00',duracao_minutos:60},clinicaOver);
  const $=(n)=>({first:()=>({json: n==='Entrada da agenda'?{operacao:'consultar'}:clinica})});
  const $input={all:()=>eventos.map(e=>({json:e}))};
  const fn=new Function('$','$input','DateTime',code);
  return fn($,$input,DateTime)[0].json;
}
const ev=(s,e,t='Paciente')=>({summary:t,start:{dateTime:s},end:{dateTime:e}});
// terça 01/12/2026 15:00 BRT; eventos: quarta 02/12 13:00-14:00 e 17:00-18:00 ; dia cheio "AGENDA FECHADA" quinta 03/12
const r=run('2026-12-01T15:00:00-03:00',[
  ev('2026-12-02T13:00:00-03:00','2026-12-02T14:00:00-03:00'),
  ev('2026-12-02T17:00:00-03:00','2026-12-02T18:00:00-03:00'),
  {summary:'AGENDA FECHADA',start:{date:'2026-12-03'},end:{date:'2026-12-04'}},
]);
console.log('sucesso',r.sucesso,'| livres:',r.horarios_livres.length);
const porDia={};r.horarios_livres.forEach(h=>{(porDia[h.data]=porDia[h.data]||[]).push(h.hora)});
console.log(JSON.stringify(porDia,null,0));
const falhas=[];
// regras
r.horarios_livres.forEach(h=>{
  const d=new Date(h.iso); 
  if(h.data==='2026-12-03') falhas.push('dia fechado oferecido '+h.iso);
  if(['sábado','domingo'].includes(h.dia_semana)) falhas.push('fim de semana '+h.iso);
  const [hh,mm]=h.hora.split(':').map(Number); const m=hh*60+mm;
  if(m<570||m+60>1080) falhas.push('fora do expediente '+h.iso);
  if(m<780&&m+60>720) falhas.push('almoço '+h.iso);
});
const t=(d,h)=>r.horarios_livres.some(x=>x.data===d&&x.hora===h);
if(t('2026-12-01','15:00')||t('2026-12-01','16:30')) falhas.push('início em <3h oferecido hoje'); // 15h agora -> só >=18h, nada hoje
if(t('2026-12-02','12:30')||t('2026-12-02','13:00')||t('2026-12-02','12:00')) falhas.push('sobrepõe evento 13-14 ou almoço');
if(t('2026-12-02','16:30')||t('2026-12-02','17:00')) falhas.push('sobrepõe evento 17-18');
if(!t('2026-12-02','09:30')||!t('2026-12-02','14:00')||!t('2026-12-02','15:30')||!t('2026-12-02','16:00')) falhas.push('faltou horário livre esperado na quarta');
if(!t('2026-12-04','09:30')) falhas.push('sexta 04/12 deveria ter vaga');
console.log(falhas.length?('FALHAS:\n'+falhas.join('\n')):'OK regras de slots');
console.log('primeiro:',r.horarios_livres[0].rotulo,'| dias com vaga:',Object.keys(porDia).length);
// Google fora: Settings now sem eventos => tudo livre
const r2=run('2026-12-01T09:00:00-03:00',[{}]);
console.log('sem eventos, hoje 9h, primeiro slot:',r2.horarios_livres[0].rotulo);
