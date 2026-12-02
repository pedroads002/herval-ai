// Renderiza o prompt do Supervisor1 fora do n8n: avalia cada {{ ... }} com os
// dados de uma clínica. Serve para provar que a clínica 39 continua com o
// mesmo texto e que as demais não carregam nada do Dr. Geronimo.
const { perfilDaClinica } = require("../perfil-da-clinica.js");

const BASE = {
  lead_nome: "Ana", lead_origem: "Meta Ads", lead_etapa: "Em Contato", ja_e_paciente: false,
  especialidade_nome: null, historico: [], historico_agendamentos: [],
  objecoes: [], roteiro_das_pausadas: [],
  especialidades_ativas: [{ nome: "Blefaroplastia", duracao_minutos: 60, valor_medio_de: 8000, valor_medio_ate: 12000 }],
  tom_predominante: "Acolhedor", horario_funcionamento: "Seg a sex, 9h30 às 18h",
  historia: "História X.", diferenciais: "Diferencial Y.", principais_dores_texto: "olhar cansado",
  faixa_etaria_texto: "de 35 a 65 anos", classe_economica_texto: "A, B", prioridade_comercial: "Alta",
  objetivo_atendimento: "Agendar avaliação", informacoes_a_evitar: "", observacoes_atendimento: "",
  politica_de_valores: "Só se perguntarem", pode_informar_valor_texto: "sim",
  parcelamento_texto: "em até 12x", formas_pagamento_texto: "Pix, cartão", convenios_texto: null,
  tem_avaliacao_texto: "sim", tipo_avaliacao: "Presencial", avaliacao_quando_cobrada: null,
  avaliacao_valor_texto: null, avaliacao_abate_texto: null
};
const CLINICAS = {
  39: Object.assign({}, BASE, { clinica_nome: "Dr. Geronimo Silva", clinica_nome_exibicao: "Dr. Geronimo",
    endereco: "Rua Mediterrâneo, 290, Edifício Mediterrâneo - Sala 111 - 11º andar, Jardim do Mar - São Bernardo do Campo",
    avaliacao_gratuita_texto: "sim" }),
  18: Object.assign({}, BASE, { clinica_nome: "Cliente Teste 02", clinica_nome_exibicao: "Dr. Teste",
    endereco: "chácara 129A rua 12A lote 31 apartamento 105", avaliacao_gratuita_texto: "não",
    tem_avaliacao_texto: "sim", tipo_avaliacao: "Ambas", avaliacao_quando_cobrada: "Sempre", pode_informar_valor_texto: "não" }),
  28: Object.assign({}, BASE, { clinica_nome: "Dra. Teste 03", clinica_nome_exibicao: "Teste 03",
    endereco: "SHVP Rua 03, Arena Shopping, Sala 101, Vicente Pires - 72.007-770", avaliacao_gratuita_texto: null,
    tem_avaliacao_texto: null, tipo_avaliacao: null, pode_informar_valor_texto: null })
};

function renderizar(prompt, ctx, comPerfil) {
  const fix = {
    "Contexto e Travas": ctx,
    "Montar situação e detectar escolha": { estado_texto: "(estado)" },
    "Anotar falha do agendamento": { estado_texto: "(falha)" },
    "Dados1": { Telefone: "5561999990000" },
    "Perfil da clínica": { perfil: perfilDaClinica(ctx) }
  };
  const dollar = (n) => ({ first: () => ({ json: fix[n] || {} }), all: () => [{ json: fix[n] || {} }] });
  const now = { format: () => "quarta-feira, 2 de dezembro de 2026 12:00" };
  let out = "", i = 0;
  while (i < prompt.length) {
    const a = prompt.indexOf("{{", i);
    if (a < 0) { out += prompt.slice(i); break; }
    out += prompt.slice(i, a);
    let d = 2, k = a + 2;
    while (k < prompt.length && d > 0) { const c = prompt[k]; if (c === "{") d++; else if (c === "}") d--; k++; }
    const expr = prompt.slice(a + 2, k - 2);
    let val;
    try { val = new Function("$", "$now", "return (" + expr + ")")(dollar, now); }
    catch (e) { throw new Error("Expressão falhou: " + expr.slice(0, 120) + " -> " + e.message); }
    out += val == null ? "" : String(val);
    i = k;
  }
  return out;
}
module.exports = { renderizar, CLINICAS };
