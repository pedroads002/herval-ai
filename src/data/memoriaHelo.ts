/**
 * Tipos e constantes da memória da Helô, sem nada de servidor: a tela (componente
 * de cliente) importa daqui. `lib/dados/memoriaHelo.ts` é só do servidor.
 */
/**
 * Limites separados por camada, iguais para toda clínica (decisão do dono,
 * 18/12/2026): até 6 regras gerais (valem para todas) e até 6 próprias por
 * clínica. A Helô lê no máximo 12. Os mesmos números estão no gatilho
 * `helo_memoria_limite_vagas` e em `n8n/helo-estado/ler-estado.sql`.
 */
export const LIMITE_DE_REGRAS_GERAIS = 6;
export const LIMITE_DE_REGRAS_PROPRIAS = 6;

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
