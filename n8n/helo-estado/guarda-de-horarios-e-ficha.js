// Guarda de saída: nenhuma data ou horário sai da Helô se não estiver na lista
// de horários livres consultada nesta mesma mensagem (ou entre os que ela já
// tinha oferecido e continuam válidos). Também registra, na ficha, o que ela
// ofereceu e o que já disse. Se esta guarda quebrar, a resposta segue como veio.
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

// --- o que ela ofereceu / disse, para a ficha --------------------------------
const tnorm = norm(texto);
function horaRe(hhmm) { const h = String(Number(hhmm.slice(0, 2))); const mm = hhmm.slice(3); return new RegExp("(?:\\b" + h + "h" + (mm === "00" ? "(?!\\d)" : mm) + "|\\b" + pad(h) + ":" + mm + ")"); }
const ofertados = [];
if (texto && texto !== "SILENCIO_TOTAL") {
  livres.forEach((l) => {
    const d = dataBr(l.data);
    if (!horaRe(l.hora).test(tnorm)) return;
    if (tnorm.indexOf(d) !== -1 || tnorm.indexOf(norm(l.dia_semana)) !== -1) ofertados.push({ iso: l.iso, data: l.data, hora: l.hora, dia_semana: l.dia_semana, rotulo: l.rotulo });
  });
}
const vistos = {}; const ofertadosUnicos = ofertados.filter((o) => { if (vistos[o.iso]) return false; vistos[o.iso] = true; return true; }).slice(0, 3);

const acoesAntes = paraObjeto(estado.acoes);
const acoes = Object.assign({}, acoesAntes);
const agoraIso = agora.toISO();
if (/mediterr/i.test(texto) || /maps\.app\.goo\.gl/i.test(texto)) acoes.endereco_enviado = acoesAntes.endereco_enviado || agoraIso;
if (/cortesia/i.test(texto)) acoes.cortesia_explicada = acoesAntes.cortesia_explicada || agoraIso;

let situacao = estado.situacao_agendamento || "nenhum";
let horarios = Array.isArray(estado.horarios_oferecidos) ? estado.horarios_oferecidos : [];
let oferecidoEm = estado.oferecido_em ? new Date(estado.oferecido_em).toISOString() : "";
if (texto === "SILENCIO_TOTAL") { situacao = "agendado"; horarios = []; }
else if (ofertadosUnicos.length) { situacao = "oferecido"; horarios = ofertadosUnicos; oferecidoEm = agoraIso; }
else if (temAtivo) { situacao = "agendado"; horarios = []; }

const ultima = texto === "SILENCIO_TOTAL" ? String(estado.ultima_resposta || "") : texto.slice(0, 600);

return [{
  json: {
    ...entrada,
    output: texto,
    guarda_bloqueou: guardaBloqueou,
    texto_antes_da_guarda: guardaBloqueou ? antes : undefined,
    estado_novo: {
      lead_id: leadId,
      situacao: situacao,
      horarios: JSON.stringify(horarios),
      oferecido_em: oferecidoEm,
      consultada_em: base.agenda_ok !== undefined ? agoraIso : "",
      agenda_ok: agendaOk,
      acoes: JSON.stringify(acoes),
      ultima_resposta: ultima
    }
  },
  pairedItem: { item: 0 }
}];
