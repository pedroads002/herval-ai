export const TIPOS_DE_MEMORIA = [
  { valor: "boa_pratica", rotulo: "Boa prática" },
  { valor: "erro_a_evitar", rotulo: "Erro a evitar" },
  { valor: "exemplo", rotulo: "Exemplo" },
  { valor: "objecao", rotulo: "Objeção" },
  { valor: "fato_clinica", rotulo: "Fato da clínica" },
  { valor: "pergunta_frequente", rotulo: "Pergunta frequente" },
] as const;

export type TipoDeMemoria = (typeof TIPOS_DE_MEMORIA)[number]["valor"];
export type StatusDaMemoria = "sugerida" | "aprovada" | "arquivada";

/** A Helô lê no máximo isto por conversa (ver `ler-estado.sql` no n8n). */
export const LIMITE_NO_PROMPT = 10;

export type ItemDeMemoria = {
  id: number;
  clinicaId: number | null;
  tipo: TipoDeMemoria;
  titulo: string;
  texto: string;
  exemplo: string | null;
  status: StatusDaMemoria;
  origem: string;
  aprovadoPor: string | null;
  aprovadoEm: string | null;
  criadoEm: string;
};

export type ClinicaDaMemoria = { id: number; nome: string };
