/**
 * Modelos de mensagem no chat: os tipos e as regras puras (sem banco e sem
 * sessão), para a tela, a ação do servidor e a rota de envio usarem as mesmas.
 *
 * Um "modelo" é um template ATIVO da clínica do lead: uma ou mais mensagens
 * (texto, imagem, áudio ou vídeo) que a pessoa escolhe e manda de uma vez.
 */

import type { FormatoDeMensagem } from "@/data/templates";

export type MensagemDoModelo = {
  formato: FormatoDeMensagem;
  texto: string | null;
  midiaUrl: string | null;
};

export type ModeloDoChat = {
  id: number;
  nome: string;
  categoria: string;
  /** Categoria da Helô (as 6 de sempre) ou categoria nova. */
  categoriaSistema: boolean;
  /** Algum texto usa `{data_e_horario}`: só dá para enviar a quem tem consulta. */
  usaDataEHorario: boolean;
  mensagens: MensagemDoModelo[];
};

export type ModelosDoLead = {
  modelos: ModeloDoChat[];
  /** O primeiro nome do lead, para a prévia. Vazio quando não há nome. */
  primeiroNome: string;
  /** A próxima consulta marcada, já escrita como a Helô escreve; nula sem consulta. */
  consulta: string | null;
  falha: string | null;
};

/** O teto da espera entre mensagens no envio manual, em segundos. */
export const ESPERA_MAXIMA_NO_CHAT_S = 30;

/** "Terça, 22/12/2026 às 10h00": o mesmo formato que a Helô usa. */
export function textoDaConsulta(data: string, hora: string): string | null {
  const partes = data.split("-").map(Number);
  if (partes.length !== 3 || partes.some((n) => !Number.isInteger(n))) return null;
  const [ano, mes, dia] = partes;

  const diaDaSemana = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(ano, mes - 1, dia)));
  const nome = diaDaSemana.charAt(0).toUpperCase() + diaDaSemana.slice(1);

  const [hh, mm] = hora.split(":");
  if (!hh || !mm) return null;

  const dd = String(dia).padStart(2, "0");
  const mmes = String(mes).padStart(2, "0");
  return `${nome}, ${dd}/${mmes}/${ano} às ${hh.padStart(2, "0")}h${mm.padStart(2, "0")}`;
}

/** Primeiro nome de "Maria da Silva" -> "Maria". */
export function primeiroNomeDe(nome: string | null | undefined): string {
  return (nome ?? "").trim().split(/\s+/)[0] ?? "";
}

/**
 * Troca `{primeiro_nome}` e `{data_e_horario}` do jeito que a Helô troca:
 * sem nome, "{primeiro_nome}, " some inteiro, em vez de sobrar uma vírgula.
 */
export function aplicarVariaveis(
  texto: string,
  primeiroNome: string,
  dataEHorario: string,
): string {
  let resultado = texto;
  if (primeiroNome) {
    resultado = resultado.split("{primeiro_nome}").join(primeiroNome);
  } else {
    resultado = resultado
      .split("{primeiro_nome}, ")
      .join("")
      .split("{primeiro_nome}")
      .join("");
  }
  return resultado.split("{data_e_horario}").join(dataEHorario);
}

export function usaDataEHorario(mensagens: MensagemDoModelo[]): boolean {
  return mensagens.some((m) => (m.texto ?? "").includes("{data_e_horario}"));
}
