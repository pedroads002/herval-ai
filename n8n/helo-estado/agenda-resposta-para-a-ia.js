const entrada = $("Entrada da agenda").first().json;
const operacao = String(entrada.operacao || "").trim();
const itens = $input.all();
const primeiro = (itens[0] && itens[0].json) || {};

// Qualquer ramo que ja decidiu recusar passa direto.
if (primeiro.sucesso === false) {
  return [{ json: primeiro }];
}

if (operacao === "criar") {
  const v = $("Validar pedido de criacao").first().json;
  const clinica = $("Buscar agenda da clinica").first().json;

  let gravado = null;
  try { gravado = $("Gravar agendamento").first().json; } catch (e) { gravado = null; }
  const agendamentoId = (gravado && gravado.agendamento_id) || null;

  if (!agendamentoId) {
    return [{ json: {
      sucesso: false,
      operacao: "criar",
      motivo_tecnico: "evento criado no Google mas nao gravado em agendamentos",
      mensagem: "Seu horário está reservado. A equipe vai confirmar com você para fechar tudo direitinho — você não precisa fazer nada."
    } }];
  }

  const nomeCompleto = String((gravado && gravado.lead_nome) || "").trim();
  const primeiroNome = nomeCompleto.split(/\s+/)[0] || "";

  let msg = String(clinica.agenda_mensagem_confirmacao || "");
  if (primeiroNome) {
    msg = msg.split("{primeiro_nome}").join(primeiroNome);
  } else {
    msg = msg.split("{primeiro_nome}, ").join("").split("{primeiro_nome}").join("");
  }
  msg = msg.split("{data_e_horario}").join(String(v.data_e_horario || ""));

  let eventoId = null;
  try { eventoId = $("Criar compromisso").first().json.id || null; } catch (e) { eventoId = null; }

  return [{ json: {
    sucesso: true,
    operacao: "criar",
    agendamento_id: agendamentoId,
    evento_id: eventoId,
    data_e_horario: v.data_e_horario,
    mensagem_pronta: msg,
    instrucao: "Envie o conteudo de mensagem_pronta exatamente como esta, sem reescrever, sem resumir e sem acrescentar nada."
  } }];
}

// Um bloqueio de dia inteiro (ex.: "AGENDA FECHADA") nao e um horario
// ocupado: e um dia sem atendimento. Misturado na lista de ocupados ele
// some no meio de 20 compromissos e a IA acaba oferecendo aquele dia,
// descobrindo o erro so na hora de criar. Vai separado, com instrucao
// propria. O criterio principal e a COBERTURA (dia inteiro ou 6h+),
// que nao depende de ninguem digitar o titulo certo.
const HORAS_DE_BLOQUEIO = 6;
const ocupados = [];
const diasFechados = [];
for (const item of itens) {
  const ev = item.json || {};
  if (!ev.start) continue;
  const inicio = ev.start.dateTime || ev.start.date || null;
  const fim = (ev.end && (ev.end.dateTime || ev.end.date)) || null;
  const titulo = ev.summary || "(sem título)";
  const diaInteiro = Boolean(ev.start.date && !ev.start.dateTime);
  let horas = 0;
  if (inicio && fim) {
    const ms = new Date(fim).getTime() - new Date(inicio).getTime();
    if (isFinite(ms) && ms > 0) horas = ms / 3600000;
  }
  const pareceFechamento = /fechad|feriado|recesso/i.test(titulo);
  if (diaInteiro || horas >= HORAS_DE_BLOQUEIO || pareceFechamento) {
    diasFechados.push({
      titulo: titulo,
      dia: String(inicio || "").slice(0, 10),
      inicio: inicio,
      fim: fim
    });
  } else {
    ocupados.push({ titulo: titulo, inicio: inicio, fim: fim });
  }
}

// As regras de funcionamento vao junto com os ocupados: sem elas a IA so sabe
// o que esta ocupado e oferece horario fora do expediente ou dentro do almoco,
// descobrindo o erro so na hora de criar o evento.
const clinica = $("Buscar agenda da clinica").first().json;
const NOMES = { 1: "segunda", 2: "terça", 3: "quarta", 4: "quinta", 5: "sexta", 6: "sábado", 7: "domingo" };
function hhmm(valor) {
  return String(valor == null ? "" : valor).slice(0, 5);
}
const dias = Array.isArray(clinica.agenda_dias_semana) ? clinica.agenda_dias_semana.map(Number) : [];
// A duracao vem do cadastro da especialidade (cada clinica/procedimento tem a
// sua). Sem ela nao ha padrao: nenhum horario e calculado nem oferecido.
const duracao = Number(clinica.duracao_minutos) > 0 ? Number(clinica.duracao_minutos) : 0;
if (!duracao) {
  return [{ json: {
    sucesso: false,
    operacao: "consultar",
    motivo_tecnico: "duracao da consulta indefinida: especialidade do lead nao identificada",
    horarios_livres: [],
    mensagem: "Ainda não sei qual procedimento a pessoa quer avaliar, e a duração da consulta depende dele. NÃO ofereça horário agora: pergunte qual procedimento interessa e só depois consulte a agenda de novo."
  } }];
}
const temIntervalo = Boolean(clinica.agenda_intervalo_inicio && clinica.agenda_intervalo_fim);
const intervaloTexto = temIntervalo
  ? hhmm(clinica.agenda_intervalo_inicio) + " às " + hhmm(clinica.agenda_intervalo_fim)
  : null;

const regras = {
  dias_com_atendimento: dias.slice().sort(function (a, b) { return a - b; })
    .map(function (d) { return NOMES[d]; })
    .filter(Boolean),
  horario_de_atendimento: hhmm(clinica.agenda_hora_inicio) + " às " + hhmm(clinica.agenda_hora_fim),
  duracao_da_consulta_minutos: duracao,
  intervalo_sem_atendimento: intervaloTexto
};

const instrucoes = [
  "Só ofereça horário em um dos dias com atendimento.",
  "A consulta leva " + duracao + " minutos: o horário oferecido mais esses " + duracao + " minutos precisam caber inteiros dentro do horário de atendimento.",
  temIntervalo
    ? "Não ofereça horário que encoste no intervalo de " + intervaloTexto + ": a consulta precisa terminar até o começo do intervalo ou começar a partir do fim dele."
    : null,
  "Não ofereça horário que caia em cima dos horários já ocupados listados aqui.",
  "A lista horarios_livres já traz só horários livres e válidos: ofereça SOMENTE horários que estejam nela.",
  diasFechados.length
    ? "NUNCA ofereça horário nos dias listados em dias_sem_atendimento: a agenda está fechada nesses dias e nenhum horário deles serve."
    : null
].filter(Boolean);


// ---------------------------------------------------------------------------
// Horários livres JÁ CALCULADOS. A Helô não deve montar a lista de horários
// livres na cabeça a partir dos ocupados: ela errava (dia fechado, almoço,
// horário já passado). O cálculo é feito aqui, com as mesmas regras que
// "Validar pedido de criacao" aplica na hora de criar, e a IA só escolhe dentro
// da lista. Só entram os próximos dias com vaga, para a lista não crescer.
// ---------------------------------------------------------------------------
const ZONA = "America/Sao_Paulo";
const PASSO_MIN = 30;           // grade de horários: de meia em meia hora
const ANTECEDENCIA_H = 3;       // não oferece horário que começa em menos de 3h
const MAX_DIAS_COM_VAGA = 5;
const agora = DateTime.now().setZone(ZONA);
const limiteInicio = agora.plus({ hours: ANTECEDENCIA_H });
function emMin(v) { const p = String(v || "").split(":"); return Number(p[0]) * 60 + Number(p[1] || 0); }
const abre = emMin(clinica.agenda_hora_inicio);
const fecha = emMin(clinica.agenda_hora_fim);
const intIni = temIntervalo ? emMin(clinica.agenda_intervalo_inicio) : null;
const intFim = temIntervalo ? emMin(clinica.agenda_intervalo_fim) : null;
const diasFechadosSet = {};
for (const f of diasFechados) { if (f.dia) diasFechadosSet[f.dia] = true; }
const ocupadosMs = [];
for (const o of ocupados) {
  const a = new Date(o.inicio).getTime();
  const b = new Date(o.fim || o.inicio).getTime();
  if (isFinite(a) && isFinite(b)) ocupadosMs.push([a, b]);
}
const NOMES_CURTOS = { 1: "segunda", 2: "terça", 3: "quarta", 4: "quinta", 5: "sexta", 6: "sábado", 7: "domingo" };
const horariosLivres = [];
const diasComVaga = [];
if (dias.length && abre < fecha) {
  for (let d = 0; d < 14 && diasComVaga.length < MAX_DIAS_COM_VAGA; d++) {
    const dia = agora.startOf("day").plus({ days: d });
    if (dias.indexOf(dia.weekday) === -1) continue;
    if (diasFechadosSet[dia.toISODate()]) continue;
    let temVaga = false;
    for (let m = abre; m + duracao <= fecha; m += PASSO_MIN) {
      if (intIni !== null && m < intFim && m + duracao > intIni) continue;
      const ini = dia.plus({ minutes: m });
      if (ini < limiteInicio) continue;
      const fimSlot = ini.plus({ minutes: duracao });
      const a = ini.toMillis();
      const b = fimSlot.toMillis();
      let livre = true;
      for (const par of ocupadosMs) { if (a < par[1] && b > par[0]) { livre = false; break; } }
      if (!livre) continue;
      const hora = ini.toFormat("HH:mm");
      const horaTxt = ini.minute === 0 ? ini.toFormat("H") + "h" : ini.toFormat("H") + "h" + ini.toFormat("mm");
      horariosLivres.push({
        iso: ini.toISO(),
        data: ini.toISODate(),
        hora: hora,
        dia_semana: NOMES_CURTOS[ini.weekday],
        rotulo: NOMES_CURTOS[ini.weekday] + ", " + ini.toFormat("dd/MM") + ", às " + horaTxt
      });
      temVaga = true;
    }
    if (temVaga) diasComVaga.push(dia.toISODate());
  }
}

return [{ json: {
  sucesso: true,
  operacao: "consultar",
  periodo_consultado: "próximos 14 dias",
  regras: regras,
  instrucoes: instrucoes,
  consulta_em: agora.toISO(),
  horarios_livres: horariosLivres,
  total_ocupados: ocupados.length,
  horarios_ocupados: ocupados,
  dias_sem_atendimento: diasFechados,
  mensagem: ocupados.length === 0
    ? "Nenhum compromisso nos próximos 14 dias. Ofereça horários seguindo as regras acima."
    : "Estes são os horários já ocupados nos próximos 14 dias. Ofereça apenas horários que respeitem as regras acima."
} }];
