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
 * O que a bolha é. Texto e, quando o envio de arquivo está ligado (ver
 * `ENVIO_DE_ARQUIVO_NO_FOLLOW_UP`), áudio e imagem enviados pelo painel. Os
 * áudios que já existiam (guardados fora do painel, no R2) aparecem só para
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
  /** Endereço do arquivo enviado pelo painel; nulo em texto e nos áudios antigos. */
  midiaUrl: string | null;
};

/**
 * Interruptor do envio de áudio e imagem pelo painel.
 *
 * **Desligado de propósito.** O workflow `Helô - Escada de follow-up` ainda só
 * sabe mandar texto e os áudios antigos (baixados do R2). Uma mensagem nova com
 * arquivo gravada agora seria enviada errado, ou travaria o degrau do lead. Só
 * muda para `true` depois que o workflow aprender a mandar o arquivo por link e
 * estiver publicado (próximo passo, com aprovação própria).
 */
export const ENVIO_DE_ARQUIVO_NO_FOLLOW_UP = false;

/** O que cada tipo de arquivo aceita; o mesmo critério de Templates do WhatsApp. */
export const TIPOS_DE_ARQUIVO_FOLLOW_UP: Record<"audio" | "imagem", string[]> = {
  audio: ["audio/mpeg", "audio/mp4", "audio/ogg", "audio/aac", "audio/amr"],
  imagem: ["image/jpeg", "image/png", "image/webp"],
};

/** Pasta (dentro do bucket `clinicas-midia`) dos arquivos da régua. */
export const PASTA_DE_ARQUIVOS_FOLLOW_UP = "follow-up-painel";

/** Uma clínica ativa, para o filtro da Régua de Automação. */
export type ClinicaDaRegua = { id: number; nome: string };
