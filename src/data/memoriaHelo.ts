/**
 * Tipos e constantes da memória da Helô, sem nada de servidor: a tela (componente
 * de cliente) importa daqui. `lib/dados/memoriaHelo.ts` é só do servidor.
 */
export const LIMITE_DE_VAGAS = 10;

export type TipoDeMemoria =
  | "boa_pratica"
  | "erro_a_evitar"
  | "exemplo"
  | "objecao"
  | "fato_clinica"
  | "pergunta_frequente";

export type StatusDaMemoria = "sugerida" | "aprovada" | "arquivada";

export type FichaDoAuditor = {
  media: number | null;
  classe: string | null;
  falhas: number;
};

export type ItemDeMemoria = {
  id: number;
  clinicaId: number | null;
  tipo: TipoDeMemoria;
  titulo: string;
  texto: string;
  status: StatusDaMemoria;
  origem: string;
  /** Lead citado como pista (só as sugestões automáticas têm). */
  leadId: number | null;
  sinal: string | null;
  aprovadoPor: string | null;
  aprovadoEm: string | null;
  criadoEm: string;
  /** Última ficha do auditor para o lead da pista, quando existir. */
  auditor: FichaDoAuditor | null;
};

export type DadosDaMemoria = {
  itens: ItemDeMemoria[];
  clinicas: { id: number; nome: string }[];
  falha: string | null;
};
