/**
 * Tipos da tela de Integrações (por clínica).
 *
 * Fora de `lib/dados/integracoes.ts` pelo mesmo motivo de `data/followUp.ts`:
 * o componente da tela é `"use client"` e não pode puxar o cliente do
 * servidor para o navegador.
 */
export type ClinicaDaIntegracao = { id: number; nome: string };

export type SituacaoDaIntegracao = "conectada" | "em_andamento" | "nao_conectada";

export type ItemDaIntegracao = {
  /** Nome curto do que está sendo conferido. */
  rotulo: string;
  /** Verdadeiro quando está tudo certo nesse item. */
  ok: boolean;
  /** Frase simples para quem não é técnico. */
  detalhe: string;
};

export type CartaoDeIntegracao = {
  id: "whatsapp" | "meta" | "agenda";
  nome: string;
  descricao: string;
  situacao: SituacaoDaIntegracao;
  /** Texto da etiqueta (ex.: "Conectado"). */
  etiqueta: string;
  itens: ItemDaIntegracao[];
};
