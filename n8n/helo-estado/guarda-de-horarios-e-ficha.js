// Guarda de saída: nenhuma data ou horário sai da Helô se não estiver na lista
// de horários livres consultada nesta mesma mensagem (ou entre os que ela já
// tinha oferecido e continuam válidos). Também registra, na ficha, o que ela
// ofereceu e o que já disse. Também barra repetição: a mesma mensagem de novo, ou
// uma segunda pergunta de confirmação depois de a pessoa já ter confirmado.
// Se esta guarda quebrar, a resposta segue como veio.
const ZONA = "America/Sao_Paulo";
const agora = DateTime.now().setZone(ZONA);
const entrada = $input.first().json || {};
let texto = String(entrada.output == null ? "" : entrada.output);
function seguro(nome) { try { return $(nome).first().json || {}; } catch (e) { return {}; } }
const base = seguro("Montar situação e detectar escolha");
const estado = seguro("Ler estado da conversa");
const livres = Array.isArray(base.livres) ? base.livres : [];
const oferecidos = Array.isArray(base.oferecidos_validos) ? base.oferecidos_validos : [];
const agendaOk = base.agenda_ok === true;
const temAtivo = base.tem_ativo === true;
const leadId = Number(base.lead_id) || null;
const recusou = base.recusou === true;

function norm(s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
function pad(n) { return String(n).padStart(2, "0"); }
function dataBr(iso) { return iso.slice(8, 10) + "/" + iso.slice(5, 7); }
function paraObjeto(v) { if (v && typeof v === "object") return v; if (typeof v === "string") { try { return JSON.parse(v) || {}; } catch (e) { return {}; } } return {}; }

const permitidos = livres.concat(oferecidos);
let guardaBloqueou = false;
const antes = texto;

if (leadId && texto && texto !== "SILENCIO_TOTAL" && !temAtivo) {
  // "das 9h30 às 18h" é o expediente da clínica, não uma oferta de horário.
  const t2 = texto.replace(/\bdas?\s+\d{1,2}\s*(?:h|:)?\s*\d{0,2}\s*(?:às|as|a|até|ate)\s+\d{1,2}\s*(?:h|:)?\s*\d{0,2}/gi, " ");
  const datas = []; const horas = []; let m;
  const reData = /\b(\d{1,2})\/(\d{1,2})\b/g;
  while ((m = reData.exec(t2))) datas.push(pad(m[1]) + "/" + pad(m[2]));
  const semData = t2.replace(reData, " ");
  const reHora = /\b(\d{1,2})\s*(?:h|:)\s*(\d{2})?(?!\d)/g;
  while ((m = reHora.exec(semData))) horas.push(pad(m[1]) + ":" + (m[2] || "00"));
  if (datas.length || horas.length) {
    const okDatas = {}; const okHoras = {}; const okPares = {}; const okDow = {};
    permitidos.forEach((l) => { okDatas[dataBr(l.data)] = true; okHoras[l.hora] = true; okPares[dataBr(l.data) + " " + l.hora] = true; okDow[norm(l.dia_semana)] = true; });
    let violou = false;
    datas.forEach((d) => { if (!okDatas[d]) violou = true; });
    horas.forEach((h) => { if (!okHoras[h]) violou = true; });
    if (datas.length && datas.length === horas.length) datas.forEach((d, i) => { if (!okPares[d + " " + horas[i]]) violou = true; });
    const reDow = /\b(segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)\b(?!\s*(?:op[çc][ãa]o|mensagem|vez))/gi;
    while ((m = reDow.exec(t2))) { if (!okDow[norm(m[1])]) violou = true; }
    if (violou) {
      guardaBloqueou = true;
      if (livres.length) {
        const s1 = livres[0];
        const doDia = livres.find((l) => l.data === s1.data && new Date(l.iso).getTime() - new Date(s1.iso).getTime() >= 2 * 3600 * 1000);
        const s2 = doDia || livres.find((l) => l.data !== s1.data) || null;
        const ofertas = s2 ? s1.rotulo + " ou " + s2.rotulo : s1.rotulo;
        texto = "Tenho " + ofertas + ".\n\nQual encaixa melhor na sua rotina? Deixo bloqueado só para você.";
      } else {
        texto = "Me conta qual dia da semana e período ficam melhores para você, que eu já vejo o melhor horário.";
      }
    }
  }
}

// --- anti-repetição ------------------------------------------------------------
// A Helô não repete o que já disse. Dois casos, ambos decididos aqui, por código:
//  a) confirmação repetida: a pessoa respondeu "sim", "ok", "obrigada" a uma
//     pergunta de confirmação e a resposta nova é outra pergunta de confirmação;
//  b) mensagem repetida: a resposta é quase igual a uma das últimas 3 que ela enviou.
// Nos dois casos nada é enviado (SILENCIO_TOTAL), a ficha não muda e a equipe é avisada
// por uma tarefa, porque a pessoa ficou sem resposta e alguém precisa assumir.
// Não vale quando a pessoa fez uma pergunta: repetir a resposta aí é legítimo.
function palavras(s) { return norm(s).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length >= 3); }
function parecido(a, b) {
  const A = new Set(palavras(a)); const B = new Set(palavras(b));
  if (A.size < 4 || B.size < 4) return false;
  let i = 0; A.forEach((w) => { if (B.has(w)) i++; });
  return i / (A.size + B.size - i) >= 0.75;
}
const msgLead = String(seguro("Mensagem Completa").mensagem_completa || "");
const ultimasIA = (Array.isArray(estado.ultimas_ia) ? estado.ultimas_ia : []).map(String);
let repeticao = "";
const textoOriginal = texto;
if (leadId && texto && texto !== "SILENCIO_TOTAL" && ultimasIA.length) {
  const lead = norm(msgLead).replace(/[^a-z0-9\s?]/g, " ").replace(/\s+/g, " ").trim();
  const fezPergunta = /\?/.test(msgLead) || /\b(endereco|onde|local|localizacao|quanto|valor|preco|como funciona|como chego|qual|quais|quando)\b/.test(lead);
  const confirmou = lead.split(" ").filter(Boolean).length <= 6
    && /^(sim|s|ok|okay|certo|isso|isso mesmo|correto|confirmado|confirmo|pode ser|combinado|fechado|beleza|blz|perfeito|obrigad[oa]|valeu|show|otimo|tudo bem|ta bom|de acordo|claro|positivo)\b/.test(lead)
    && !/\b(nao|mas|outro|outra|duvida)\b/.test(lead);
  const reConfirma = /(so|apenas) (para|pra) eu deixar tudo certinho|so (me )?confirma|confirm(a|ar) (mais )?uma vez|mais uma vez|\b(correto|certo)\?|e esse horario mesmo|e esse mesmo|fica certo para voce|posso confirmar|esse horario encaixa/;
  if (!fezPergunta) {
    if (confirmou && reConfirma.test(norm(texto)) && reConfirma.test(norm(ultimasIA[0]))) repeticao = "confirmacao_repetida";
    else if (ultimasIA.slice(0, 3).some((u) => parecido(texto, u))) repeticao = "mensagem_repetida";
  }
}
if (repeticao) texto = "SILENCIO_TOTAL";

// --- o que ela ofereceu / disse, para a ficha --------------------------------
const tnorm = norm(texto);
// Cada horário citado pertence ao dia (data ou dia da semana) mencionado ANTES dele no
// texto: em "terça, 15/12, às 10h ou quarta, 16/12, às 15h" o 10h é de terça e o 15h, de quarta.
const ofertados = [];
if (texto && texto !== "SILENCIO_TOTAL") {
  const reTok = /(\d{1,2})\/(\d{1,2})|\b(segunda|terca|quarta|quinta|sexta|sabado|domingo)\b|(\d{1,2})\s*(?:h|:)\s*(\d{2})?(?!\d)/g;
  let ctx = null; const soltas = []; let t;
  const casar = (c, hhmm) => {
    if (!c) return null;
    const cand = livres.filter((l) => l.hora === hhmm && ((c.data && dataBr(l.data) === c.data) || (!c.data && c.dow && norm(l.dia_semana) === c.dow)));
    return cand.length ? cand[0] : null;
  };
  while ((t = reTok.exec(tnorm))) {
    if (t[1]) { ctx = { dow: ctx ? ctx.dow : null, data: pad(t[1]) + "/" + pad(t[2]) }; }
    else if (t[3]) { ctx = { dow: t[3], data: null }; }
    else {
      const hhmm = pad(t[4]) + ":" + (t[5] || "00");
      const l = casar(ctx, hhmm);
      if (l) ofertados.push({ iso: l.iso, data: l.data, hora: l.hora, dia_semana: l.dia_semana, rotulo: l.rotulo });
      else if (!ctx) soltas.push(hhmm);
    }
  }
  if (soltas.length && ctx) soltas.forEach((hhmm) => { const l = casar(ctx, hhmm); if (l) ofertados.push({ iso: l.iso, data: l.data, hora: l.hora, dia_semana: l.dia_semana, rotulo: l.rotulo }); });
}
const vistos = {}; let ofertadosUnicos = ofertados.filter((o) => { if (vistos[o.iso]) return false; vistos[o.iso] = true; return true; });

// --- duas opções, em DIAS DIFERENTES -----------------------------------------------
// A oferta ideal são duas datas/horários distintos (ex.: "terça, 15/12, às 10h ou quinta,
// 17/12, às 11h"). Dois horários no mesmo dia ficam colados (a consulta é longa) e limitam
// a escolha. Se a resposta cita 3 ou mais horários, ou dois no mesmo dia, a guarda refaz a
// oferta: o horário mais próximo citado + o mais próximo citado em OUTRO dia; se todos são do
// mesmo dia, o primeiro horário livre de outro dia, de preferência no mesmo período do dia
// (manhã, tarde, noite). Os blocos sem horário (acolhimento) são mantidos.
let limitouOpcoes = false;
if (ofertadosUnicos.length >= 2 && texto !== "SILENCIO_TOTAL") {
  const porIso = (x, y) => new Date(x.iso).getTime() - new Date(y.iso).getTime();
  const ord = ofertadosUnicos.slice().sort(porIso);
  const s1 = ord[0];
  const mesmoDia = ord.every((o) => o.data === s1.data);
  if (ord.length > 2 || mesmoDia) {
    let s2 = ord.find((o) => o.data !== s1.data) || null;
    if (!s2) {
      const periodo = (h) => { const n = Number(String(h).slice(0, 2)); return n < 12 ? "m" : n < 18 ? "t" : "n"; };
      const depois = livres.filter((l) => l.data > s1.data);
      s2 = depois.find((l) => periodo(l.hora) === periodo(s1.hora)) || depois[0] || livres.find((l) => l.data !== s1.data) || null;
    }
    const duas = (s2 ? [s1, s2] : ord.slice(0, 2)).sort(porIso);
    const oferta = "Tenho " + duas[0].rotulo + " ou " + duas[1].rotulo + ".\n\nQual encaixa melhor na sua rotina? Deixo bloqueado só para você.";
    const reTemHora = /\d{1,2}\s*(?:h|:)\s*\d{0,2}/;
    const blocos = texto.split(/\n\s*\n/);
    const semHora = blocos.filter((b) => !reTemHora.test(b));
    texto = (semHora.length ? semHora.join("\n\n") + "\n\n" : "") + oferta;
    ofertadosUnicos = duas.map((d) => ({ iso: d.iso, data: d.data, hora: d.hora, dia_semana: d.dia_semana, rotulo: d.rotulo }));
    limitouOpcoes = true;
  }
}

const acoesAntes = paraObjeto(estado.acoes);
const acoes = Object.assign({}, acoesAntes);
const agoraIso = agora.toISO();
// "Endereço enviado": a resposta cita a rua do endereço CADASTRADO da clínica
// (nada fixo de uma clínica aqui) ou traz o link do mapa.
const enderecoCadastrado = String(seguro("Contexto e Travas").endereco || "");
const ruaCadastrada = norm(enderecoCadastrado.split(/\s*[,;]\s*|\s+[-–—]\s+/)[0] || "")
  .replace(/^(?:rua|r\.|avenida|av\.?|alameda|travessa|rodovia|estrada|praca|largo)\s+/, "").trim();
const citouEndereco = ruaCadastrada.length >= 4 && norm(texto).indexOf(ruaCadastrada) !== -1;
if (citouEndereco || /maps\.app\.goo\.gl/i.test(texto)) acoes.endereco_enviado = acoesAntes.endereco_enviado || agoraIso;
if (/cortesia/i.test(texto)) acoes.cortesia_explicada = acoesAntes.cortesia_explicada || agoraIso;
if (repeticao) { acoes.repeticoes_barradas = (Number(acoesAntes.repeticoes_barradas) || 0) + 1; acoes.ultima_repeticao_barrada = agoraIso; }

let situacao = estado.situacao_agendamento || "nenhum";
let horarios = Array.isArray(estado.horarios_oferecidos) ? estado.horarios_oferecidos : [];
let oferecidoEm = estado.oferecido_em ? new Date(estado.oferecido_em).toISOString() : "";
if (repeticao) { /* ficha não muda: nada foi enviado */ }
else if (texto === "SILENCIO_TOTAL") { situacao = "agendado"; horarios = []; }
else if (ofertadosUnicos.length) { situacao = "oferecido"; horarios = ofertadosUnicos; oferecidoEm = agoraIso; }
// Recusa limpa a oferta pendente: sem isto, uma confirmação ambígua (“ok”, “certo”)
// numa mensagem seguinte resgatava a oferta já recusada e virava agendamento sozinho.
else if (recusou) { situacao = "nenhum"; horarios = []; oferecidoEm = ""; }
else if (temAtivo) { situacao = "agendado"; horarios = []; }

const ultima = texto === "SILENCIO_TOTAL" ? String(estado.ultima_resposta || "") : texto.slice(0, 600);

return [{
  json: {
    ...entrada,
    output: texto,
    guarda_bloqueou: guardaBloqueou,
    limitou_opcoes: limitouOpcoes || undefined,
    texto_antes_da_guarda: guardaBloqueou ? antes : undefined,
    repeticao_barrada: repeticao || undefined,
    texto_barrado: repeticao ? textoOriginal : undefined,
    estado_novo: {
      lead_id: leadId,
      situacao: situacao,
      horarios: JSON.stringify(horarios),
      oferecido_em: oferecidoEm,
      consultada_em: base.agenda_ok !== undefined ? agoraIso : "",
      agenda_ok: agendaOk,
      acoes: JSON.stringify(acoes),
      ultima_resposta: ultima,
      barrada: !!repeticao,
      aviso: repeticao ? "A Helô ia repetir uma mensagem para quem já respondeu e a resposta não foi enviada. Conferir a conversa e registrar o agendamento ou responder manualmente." : ""
    }
  },
  pairedItem: { item: 0 }
}];
