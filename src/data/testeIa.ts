/**
 * Os cenários da tela "Teste da IA".
 *
 * Moram no banco (`teste_ia_cenarios` e `teste_ia_mensagens`), por clínica, e só
 * a equipe Herval (ADM) lê e grava. Nada aqui chama uma IA de verdade nem envia
 * mensagem para ninguém: é um roteiro, para a equipe ver o tom das respostas
 * antes de qualquer coisa ir para o ar.
 *
 * `clinicaId` nulo = MODELO: ponto de partida que se copia para uma clínica.
 */
export type AutorMensagem = "Lead" | "IA" | "Humano" | "Sistema";

export const AUTORES: AutorMensagem[] = ["Lead", "IA", "Humano", "Sistema"];

export type MensagemSimulada = {
  autor: AutorMensagem;
  texto: string;
  /** De qual tela do sistema veio esse conteúdo. */
  fonte?: string;
};

export type Cenario = {
  id: number;
  /** Nulo = modelo, que vale como ponto de partida para qualquer clínica. */
  clinicaId: number | null;
  nome: string;
  descricao: string;
  ativo: boolean;
  mensagens: MensagemSimulada[];
};

/** Uma clínica ativa, para o filtro da tela. */
export type ClinicaDoTeste = {
  id: number;
  nome: string;
};

/**
 * Os dados cadastrados da clínica que trocam os marcadores `{...}` dos textos.
 * Vazio = não cadastrado: o marcador aparece como "[... não cadastrado]" em vez
 * de um valor inventado.
 */
export type DadosDaClinicaParaMarcadores = {
  clinica: string;
  endereco: string;
  cidade: string;
  profissional: string;
  formas_de_pagamento: string;
  parcelamento: string;
  horario_de_atendimento: string;
  avaliacao_valor: string;
};

export const MARCADORES: {
  chave: keyof DadosDaClinicaParaMarcadores;
  rotulo: string;
}[] = [
  { chave: "clinica", rotulo: "Nome da clínica" },
  { chave: "profissional", rotulo: "Profissional" },
  { chave: "endereco", rotulo: "Endereço" },
  { chave: "cidade", rotulo: "Cidade" },
  { chave: "horario_de_atendimento", rotulo: "Horário de atendimento" },
  { chave: "formas_de_pagamento", rotulo: "Formas de pagamento" },
  { chave: "parcelamento", rotulo: "Parcelamento (nº de vezes)" },
  { chave: "avaliacao_valor", rotulo: "Valor da avaliação" },
];

export type DadosDoTesteIa = {
  clinicas: ClinicaDoTeste[];
  /** Cenários da clínica escolhida (ou só os modelos, quando nenhuma). */
  cenarios: Cenario[];
  /** Os modelos, sempre: servem para copiar para a clínica escolhida. */
  modelos: Cenario[];
  /** Preenche os marcadores da clínica escolhida; nulo quando só há modelos. */
  dadosDaClinica: DadosDaClinicaParaMarcadores | null;
  /** A clínica aberta no filtro; nulo quando só os modelos aparecem. */
  clinicaEscolhida: number | null;
  falha: string | null;
};

/** Troca os marcadores pelo dado cadastrado; sem dado, deixa um aviso visível. */
export function preencherMarcadores(
  texto: string,
  dados: DadosDaClinicaParaMarcadores | null,
): string {
  return texto.replace(/\{([a-z_]+)\}/g, (inteiro, chave: string) => {
    const conhecido = MARCADORES.find((m) => m.chave === chave);
    if (!conhecido) return inteiro;
    const valor = dados ? dados[conhecido.chave].trim() : "";
    return valor !== ""
      ? valor
      : `[${conhecido.rotulo.toLowerCase()} não cadastrado]`;
  });
}
