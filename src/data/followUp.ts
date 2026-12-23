/**
 * Tipos e constantes dos textos de follow-up (régua de automação).
 *
 * Fica fora de `lib/dados/followUp.ts` de propósito: aquele arquivo importa
 * `criarClienteServidor`, que depende de `next/headers` e só roda no
 * servidor. `GerenciadorFollowUp.tsx` é `"use client"` e precisa destes
 * tipos — se importasse de `lib/dados`, o bundler levaria o cliente do
 * Supabase junto para o navegador. Mesma separação de `data/objecoes.ts`
 * (que `GerenciadorObjecoes.tsx` importa) e `lib/dados/objecoes.ts` (que só
 * o servidor importa).
 */
export type EtapaDeFollowUp = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7";

export const ETAPAS_DE_FOLLOW_UP: EtapaDeFollowUp[] = [
  "F1",
  "F2",
  "F3",
  "F4",
  "F5",
  "F6",
  "F7",
];

/**
 * O que a bolha é. Hoje a tela só cria texto; áudio já existe nas sequências de
 * algumas clínicas (arquivo guardado fora do painel) e aparece aqui só para
 * leitura, para ninguém apagar sem querer um áudio que o n8n envia.
 */
export type TipoDeMensagemFollowUp = "texto" | "audio" | "imagem";

export type MensagemFollowUp = {
  id: number;
  etapa: EtapaDeFollowUp;
  ordem: number;
  texto: string;
  delaySegundos: number;
  tipo: TipoDeMensagemFollowUp;
};

/** Uma clínica ativa, para o filtro da Régua de Automação. */
export type ClinicaDaRegua = { id: number; nome: string };
