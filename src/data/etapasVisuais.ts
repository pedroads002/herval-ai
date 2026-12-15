/**
 * As etapas do Funil como a PESSOA enxerga: 10 colunas em vez de 16.
 *
 * O banco, o n8n e os relatórios continuam falando F1 a F7 (a régua de
 * follow-up manda uma mensagem por passo). Aqui só se agrupa o que vai para a
 * tela: F1 a F7 viram "Follow-Up", e o passo continua visível numa etiqueta
 * ("Follow-Up · F3"). Nada neste arquivo grava, calcula métrica nem decide
 * regra; quem precisa gravar converte de volta com `etapaParaGravar`.
 *
 * Fica em `data/` (sem sessão nem banco) pelo mesmo motivo de `leads.ts`: cada
 * regra daqui pode ser conferida sozinha.
 */

import { etapasFunil, type EtapaFunil } from "@/data/leads";

/** Os sete passos da régua de follow-up, na ordem. */
export const ETAPAS_DO_FOLLOW_UP: readonly EtapaFunil[] = [
  "F1",
  "F2",
  "F3",
  "F4",
  "F5",
  "F6",
  "F7",
];

/** O nome do grupo na tela. */
export const FOLLOW_UP = "Follow-Up" as const;

type PassoDeFollowUp = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7";

/** Uma etapa como a tela mostra: as de sempre, mais o grupo "Follow-Up". */
export type EtapaVisual = Exclude<EtapaFunil, PassoDeFollowUp> | typeof FOLLOW_UP;

/** Em que passo da régua o lead está, ou nulo fora do Follow-Up. */
export function passoDoFollowUp(etapa: string): string | null {
  return (ETAPAS_DO_FOLLOW_UP as readonly string[]).includes(etapa) ? etapa : null;
}

/** A coluna (ou opção de filtro) em que a etapa aparece. F1 a F7 viram Follow-Up. */
export function etapaVisualDe(etapa: EtapaFunil): EtapaVisual {
  return passoDoFollowUp(etapa) !== null ? FOLLOW_UP : (etapa as EtapaVisual);
}

/**
 * Texto para mostrar a etapa de UM lead: o passo vai junto, "Follow-Up · F3".
 * Etapa fora do Follow-Up sai igual. Aceita texto solto porque muita tela
 * recebe a etapa como string vinda do banco.
 */
export function rotuloDaEtapa(etapa: string): string {
  const passo = passoDoFollowUp(etapa);
  return passo !== null ? `${FOLLOW_UP} · ${passo}` : etapa;
}

/**
 * O que gravar quando a pessoa escolhe uma etapa da tela. "Follow-Up" começa
 * pelo F1, que é onde a escada automática já coloca o lead; o resto grava igual.
 */
export function etapaParaGravar(escolhida: string): EtapaFunil {
  return (escolhida === FOLLOW_UP ? "F1" : escolhida) as EtapaFunil;
}

/** As 10 etapas da tela, na ordem do Funil, sem repetir o Follow-Up. */
export const etapasVisuais: EtapaVisual[] = etapasFunil.reduce<EtapaVisual[]>(
  (lista, etapa) => {
    const visual = etapaVisualDe(etapa);
    return lista.includes(visual) ? lista : [...lista, visual];
  },
  [],
);

/**
 * Lê a etapa de um filtro (parâmetro de URL, seletor). Aceita o nome da tela e
 * também uma etapa antiga como "F3", de um link guardado, que cai no grupo.
 */
export function etapaVisualDaLista(
  valor: string | null | undefined,
): EtapaVisual | null {
  if (!valor) return null;
  if ((etapasVisuais as string[]).includes(valor)) return valor as EtapaVisual;
  return (etapasFunil as string[]).includes(valor)
    ? etapaVisualDe(valor as EtapaFunil)
    : null;
}

/** As etapas reais do banco que uma etapa da tela cobre. */
export function etapasDoBancoDe(visual: EtapaVisual): EtapaFunil[] {
  return visual === FOLLOW_UP ? [...ETAPAS_DO_FOLLOW_UP] : [visual as EtapaFunil];
}
