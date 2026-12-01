// Lê o que o sub-workflow de agenda respondeu ao "criar" e transforma em uma
// decisão simples. O sub-workflow só devolve SILENCIO_TOTAL depois que o
// Google criou o evento, o banco gravou E o template de confirmação saiu; é a
// regra de segurança: confirmação só depois de a agenda aceitar o registro.
const base = $("Montar situação e detectar escolha").first().json;
const escolha = base.escolha || {};
const r = ($input.first() && $input.first().json) || {};
const lead = base.lead_id;

let tipo, texto = "", situacao, agendamentoId = 0;
const msg = String(r.mensagem_pronta || r.mensagem || "").trim();

if (r.error || r.sucesso === undefined) {
  tipo = "erro"; situacao = "falhou";                      // não respondeu: nada foi confirmado
} else if (r.sucesso === true && msg === "SILENCIO_TOTAL") {
  tipo = "enviado"; situacao = "agendado";                 // template já saiu
  agendamentoId = Number(r.agendamento_id) || 0;
} else if (r.sucesso === true && msg) {
  tipo = "texto"; situacao = "agendado"; texto = msg;      // criou; o texto vai pelo caminho normal
  agendamentoId = Number(r.agendamento_id) || 0;
} else if (r.sucesso === false && /nao gravado em agendamentos/i.test(String(r.motivo_tecnico || "")) && msg) {
  tipo = "recusa"; situacao = "agendado"; texto = msg;     // evento existe no Google: não recriar
} else if (r.sucesso === false && msg) {
  tipo = "recusa"; situacao = "nenhum"; texto = msg;       // recusa com mensagem pronta para o lead
} else {
  tipo = "erro"; situacao = "falhou";
}

const sessao = String($("Dados1").first().json.Instance || "") + "|" + String($("Dados1").first().json.Telefone || "");
let memoriaIA = "";
if (tipo === "enviado") memoriaIA = "[Agendamento confirmado: " + (escolha.rotulo || "") + ". A mensagem de confirmação com endereço e localização já foi enviada.]";
else if (tipo === "texto" || tipo === "recusa") memoriaIA = texto;

return [{
  json: {
    tipo: tipo,
    output: texto,
    situacao: situacao,
    lead_id: lead,
    escolha: escolha,
    agendamento_id: agendamentoId,
    sessao: sessao,
    mensagem_lead: base.mensagem_lead || "",
    memoria_ia: memoriaIA,
    tem_texto: Boolean(texto)
  },
  pairedItem: { item: 0 }
}];
