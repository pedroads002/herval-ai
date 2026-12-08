// Monta, antes de a Helô responder, o que o SISTEMA sabe desta conversa e
// decide se o lead acabou de escolher um horário que já tinha sido oferecido.
// Não envia nada e não grava nada: só lê e decide. Qualquer falha aqui cai
// para o caminho normal (a Helô responde), nunca derruba o atendimento.
const ZONA = "America/Sao_Paulo";
const agora = DateTime.now().setZone(ZONA);

function seguro(nome) { try { return $(nome).first().json || {}; } catch (e) { return {}; } }
const ctx = seguro("Contexto e Travas");
const estado = seguro("Ler estado da conversa");
const consulta = seguro("Consultar agenda (passo fixo)");
const mensagem = String(seguro("Mensagem Completa").mensagem_completa || "");

const agendaOk = consulta.sucesso === true && Array.isArray(consulta.horarios_livres);
const livres = agendaOk ? consulta.horarios_livres : [];

function norm(s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
function pad(n) { return String(n).padStart(2, "0"); }
function horaTxt(hhmm) { const p = String(hhmm).split(":"); return Number(p[0]) + "h" + (p[1] && p[1] !== "00" ? p[1] : ""); }
function dataBr(iso) { return iso.slice(8, 10) + "/" + iso.slice(5, 7); }
function paraArray(v) { if (Array.isArray(v)) return v; if (typeof v === "string") { try { const j = JSON.parse(v); return Array.isArray(j) ? j : []; } catch (e) { return []; } } return []; }
function paraObjeto(v) { if (v && typeof v === "object") return v; if (typeof v === "string") { try { return JSON.parse(v) || {}; } catch (e) { return {}; } } return {}; }

// --- horários oferecidos antes, ainda válidos ------------------------------
const ativo = paraObjeto(estado.agendamento_ativo);
const temAtivo = Boolean(ativo && ativo.id);
const oferecidosBrutos = paraArray(estado.horarios_oferecidos);
const oferecidoEm = estado.oferecido_em ? new Date(estado.oferecido_em).getTime() : 0;
const recente = oferecidoEm && (agora.toMillis() - oferecidoEm) < 72 * 3600 * 1000;
const instLivres = {};
livres.forEach((l) => { instLivres[new Date(l.iso).getTime()] = true; });
let oferecidos = [];
if (estado.situacao_agendamento === "oferecido" && recente) {
  oferecidos = oferecidosBrutos.filter((o) => {
    const t = new Date(o.iso).getTime();
    if (!isFinite(t) || t < agora.toMillis()) return false;      // já passou
    return agendaOk ? Boolean(instLivres[t]) : true;        // sumiu da agenda = não vale mais
  });
}

// --- o lead escolheu um dos horários oferecidos? ---------------------------
// Mesma lista de palavras usada para reconhecer recusa de uma oferta pendente
// (ver "recusou" abaixo): extraída aqui para as duas checagens não se separarem.
const NEGACAO_OFERTA = /\b(outr[oa]s? (dia|data|horario|hora|semana|periodo|turno|opcao)|nao|nunca|mas|porem|depois|infelizmente|remarc\w*|cancel\w*|desmarc\w*|so que|talvez|vou ver|vou verificar|vou confirmar|preciso ver|trocar|mudar|antes|mais cedo|mais tarde)\b/;
function detectar(texto, cands) {
  const t = norm(texto).replace(/\s+/g, " ").trim();
  if (!t || !cands.length || t.length > 120) return null;
  if (/\?/.test(t)) return null;
  if (NEGACAO_OFERTA.test(t)) return null;
  if (/\b(endereco|onde fica|localizacao|valor|preco|quanto|gratuit\w*|gratis|cortesia|parcel\w*|como funciona|qual|quais|quem|porque|por que)\b/.test(t)) return null;

  let s = t;
  let ordinal = null;
  if (/\b(segunda|2a|2o) (opcao|alternativa|horario)\b|\bopcao (2|dois)\b/.test(s)) { ordinal = 1; s = s.replace(/\b(segunda|2a|2o) (opcao|alternativa|horario)\b|\bopcao (2|dois)\b/g, " "); }
  else if (/\b(primeir[ao]|1a|1o)\b|\bopcao (1|um)\b/.test(s)) { ordinal = 0; s = s.replace(/\b(primeir[ao]|1a|1o)\b|\bopcao (1|um)\b/g, " "); }
  else if (/\bultim[ao]\b|\ba outra\b|\bo outro\b/.test(s)) { ordinal = cands.length - 1; s = s.replace(/\bultim[ao]\b|\ba outra\b|\bo outro\b/g, " "); }

  const datas = [];
  let m;
  const reData = /(\d{1,2})\s*\/\s*(\d{1,2})/g;
  while ((m = reData.exec(s))) datas.push([Number(m[1]), Number(m[2])]);
  const reDia = /\bdia (\d{1,2})\b/g;
  while ((m = reDia.exec(s))) datas.push([Number(m[1]), null]);
  const horas = [];
  const reHora = /(\d{1,2})\s*(?:h|:|horas?)\s*(\d{2})?(?!\d)/g;
  const semDatas = s.replace(reData, " ");
  while ((m = reHora.exec(semDatas))) horas.push([Number(m[1]), m[2] ? Number(m[2]) : 0]);
  const reAs = /\bas (\d{1,2})(?![\d:h\/])/g;
  while ((m = reAs.exec(semDatas))) horas.push([Number(m[1]), 0]);
  const dias = [];
  const reDow = /\b(segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/g;
  while ((m = reDow.exec(s))) dias.push(m[1]);

  const temSeletor = ordinal !== null || datas.length || horas.length || dias.length;
  if (temSeletor) {
    let f = cands.slice();
    if (ordinal !== null) { const c = cands[ordinal]; f = c ? [c] : []; }
    if (datas.length) f = f.filter((c) => datas.some((d) => Number(c.data.slice(8, 10)) === d[0] && (d[1] === null || Number(c.data.slice(5, 7)) === d[1])));
    if (dias.length) f = f.filter((c) => dias.indexOf(norm(c.dia_semana)) !== -1);
    if (horas.length) f = f.filter((c) => horas.some((h) => c.hora === pad(h[0]) + ":" + pad(h[1])));
    return f.length === 1 ? f[0] : null;
  }
  const palavras = t.split(" ").length;
  const AFIRMA = /^(sim|s|pode|pode ser|pode sim|ok|okay|combinado|fechado|perfeito|isso|isso mesmo|otimo|claro|bora|vamos|quero|confirmo|confirmado|certo|beleza|blz|esse|essa|esse mesmo|essa mesma|pode reservar|reserva|com certeza|positivo|fechou)\b/;
  if (cands.length === 1 && palavras <= 6 && AFIRMA.test(t)) return cands[0];
  return null;
}
const escolha = (!temAtivo && oferecidos.length) ? detectar(mensagem, oferecidos) : null;

// --- o lead recusou a oferta pendente? --------------------------------------
// Sem isto, uma recusa não limpava a oferta na ficha: uma confirmação ambígua
// numa mensagem seguinte ("ok", "certo") podia "resgatar" a oferta já recusada
// e virar agendamento de verdade sem o lead ter escolhido nada.
const recusou = Boolean(estado.situacao_agendamento === "oferecido" && NEGACAO_OFERTA.test(norm(mensagem)));

// --- texto que entra no prompt da Helô -------------------------------------
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const agoraTxt = DIAS[agora.weekday % 7] + ", " + agora.toFormat("dd/MM/yyyy") + ", " + agora.toFormat("HH'h'mm");
function rotuloAtivo() {
  const d = String(ativo.data_consulta || "").slice(0, 10);
  const h = String(ativo.hora_consulta || "").slice(0, 5);
  const dt = DateTime.fromISO(d + "T" + (h || "00:00"), { zone: ZONA });
  const nome = dt.isValid ? DIAS[dt.weekday % 7] : "";
  return nome + ", " + (d ? dataBr(d) : "") + (h ? ", às " + horaTxt(h) : "");
}
const linhas = [];
linhas.push("Agora são: " + agoraTxt + ".");
if (temAtivo) linhas.push("Consulta deste lead JÁ MARCADA: " + rotuloAtivo() + ". Não ofereça horário novo; só mexa nela se a pessoa pedir.");
else linhas.push("Este lead NÃO tem consulta marcada.");
const sit = estado.situacao_agendamento || "nenhum";
if (!temAtivo) {
  if (oferecidos.length) linhas.push("Você já ofereceu a ela: " + oferecidos.map((o) => o.rotulo).join(" OU ") + ". Ela ainda não escolheu" + (oferecidos.length > 1 ? " qual. Se ela responder só \"sim\" ou \"ok\", pergunte qual dos dois (uma pergunta só)." : ". Se ela confirmar, é esse horário.") );
  else if (sit === "falhou") linhas.push("Uma tentativa de marcar falhou há pouco e NADA foi confirmado a ela. Não diga que está marcado.");
  else linhas.push("Você ainda não ofereceu horário a ela" + (sit === "oferecido" ? " que continue valendo (os oferecidos antes já não estão livres ou venceram)" : "") + ".");
}
const acoes = paraObjeto(estado.acoes);
const feitas = [];
if (acoes.endereco_enviado) feitas.push("o endereço da clínica");
if (acoes.cortesia_explicada) feitas.push("a explicação da cortesia");
if (feitas.length) linhas.push("Você JÁ enviou: " + feitas.join(" e ") + ". Não repita, a não ser que ela peça de novo.");
if (estado.ultima_resposta) linhas.push("Sua última mensagem para ela foi: \"" + String(estado.ultima_resposta).replace(/\s+/g, " ").slice(0, 260) + "\". Não repita essa mesma pergunta nem a mesma ideia: se ela já respondeu, avance para o próximo passo.");

let livresTxt;
if (!agendaOk) {
  livresTxt = "A AGENDA DO GOOGLE NÃO RESPONDEU agora. NÃO cite nenhum dia nem horário para a pessoa" + (oferecidos.length ? " (exceto reafirmar os que você já ofereceu acima)" : "") + ". Pergunte que dia da semana e período ficam melhores para ela e siga a conversa.";
} else if (!livres.length) {
  livresTxt = "A agenda foi consultada e NÃO há horário livre nos próximos dias. Não cite horário; diga que vai abrir novas vagas em breve e peça um dia/período de preferência.";
} else {
  const porDia = {};
  const ordem = [];
  livres.forEach((l) => { if (!porDia[l.data]) { porDia[l.data] = { rot: l.dia_semana + ", " + dataBr(l.data), horas: [] }; ordem.push(l.data); } porDia[l.data].horas.push(horaTxt(l.hora)); });
  livresTxt = "HORÁRIOS LIVRES, consultados no Google Agenda às " + agora.toFormat("HH'h'mm") + " (esta é a ÚNICA lista de que você pode tirar horários; nenhum outro dia ou hora existe):\n" +
    ordem.map((d) => "- " + porDia[d].rot + ": " + porDia[d].horas.join(", ")).join("\n");
}


// --- memória aprovada: o que a Herval aprendeu (todas as clínicas) e o que vale para esta ---
const memoria = paraArray(estado.memoria);
function itens(lista) {
  return lista.map((m) => "- " + m.titulo + ": " + m.texto + (m.exemplo ? " Exemplo: " + m.exemplo : "")).join("\n");
}
const gerais = memoria.filter((m) => m.clinica == null);
const daClinica = memoria.filter((m) => m.clinica != null);
const partes = [];
const bp = gerais.filter((m) => m.tipo === "boa_pratica");
const er = gerais.filter((m) => m.tipo === "erro_a_evitar");
if (bp.length) partes.push("BOAS PRÁTICAS COMPROVADAS (atendimentos que levaram à consulta):\n" + itens(bp));
if (er.length) partes.push("ERROS QUE JÁ ACONTECERAM, NÃO REPITA:\n" + itens(er));
if (daClinica.length) partes.push("APRENDIZADOS DESTA CLÍNICA (valem mais que as regras gerais acima quando divergirem):\n" + itens(daClinica));
const memoriaTxt = partes.length ? "MEMÓRIA APROVADA PELA EQUIPE (use como parâmetro de como atender; não copie frase por frase):\n" + partes.join("\n\n") : "";

return [{
  json: {
    escolheu: Boolean(escolha),
    escolha: escolha || null,
    recusou: recusou,
    agenda_ok: agendaOk,
    tem_ativo: temAtivo,
    livres: livres,
    oferecidos_validos: oferecidos,
    estado_texto: linhas.join("\n") + "\n\n" + livresTxt + (memoriaTxt ? "\n\n" + memoriaTxt : ""),
    lead_id: Number(ctx.lead_id) || null,
    mensagem_lead: mensagem
  },
  pairedItem: { item: 0 }
}];
