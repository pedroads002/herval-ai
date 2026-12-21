/**
 * A via de leitura da tela "Memória da Helô".
 *
 * `helo_memoria` e `helo_avaliacoes` só aceitam leitura de quem é Herval
 * (RLS com `eh_herval_admin()`, ver `supabase/helo-memoria-painel.sql`). O n8n
 * lê a mesma tabela direto no SQL (`n8n/helo-estado/ler-estado.sql`): só o que
 * está `aprovada`, até 6 gerais + até 6 da clínica (iguais para toda clínica).
 *
 * Roda apenas no servidor.
 */
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import type {
  DadosDaMemoria,
  FichaDoAuditor,
  StatusDaMemoria,
  TipoDeMemoria,
} from "@/data/memoriaHelo";

type LinhaDeMemoria = {
  id: number;
  clinica_id: number | null;
  tipo: TipoDeMemoria;
  titulo: string;
  texto: string;
  status: StatusDaMemoria;
  origem: string;
  evidencia: { lead_id?: number; sinal?: string } | null;
  aprovado_por: string | null;
  aprovado_em: string | null;
  criado_em: string;
};

type LinhaDeAvaliacao = {
  lead_id: number;
  media: number | string | null;
  classe: string | null;
  falhas_criticas: { prova_ok?: boolean }[] | null;
};

// Clínicas de teste (Cliente Teste 02 e Dra. Teste 03): não têm lead nem
// memória e não aparecem na tela Memória da Helô. Continuam no sistema.
const CLINICAS_DE_TESTE = new Set([18, 28]);

export async function carregarMemoriaDaHelo(): Promise<DadosDaMemoria> {
  if (!supabaseConfigurado()) {
    return {
      itens: [],
      clinicas: [],
      falha: "O Supabase não está configurado neste ambiente.",
    };
  }

  const supabase = await criarClienteServidor();

  const [memoria, clinicas] = await Promise.all([
    supabase
      .from("helo_memoria")
      .select(
        "id, clinica_id, tipo, titulo, texto, status, origem, evidencia, aprovado_por, aprovado_em, criado_em",
      )
      .order("criado_em", { ascending: false })
      .order("id", { ascending: false })
      .limit(500),
    supabase.from("clinicas").select("id, nome").order("nome"),
  ]);

  if (memoria.error) {
    return {
      itens: [],
      clinicas: [],
      falha: `Não deu para ler a memória: ${memoria.error.message}`,
    };
  }

  const linhas = memoria.data as LinhaDeMemoria[];

  // Ficha mais recente do auditor para cada lead citado numa pista.
  const leads = [
    ...new Set(
      linhas
        .filter((l) => l.status === "sugerida")
        .map((l) => l.evidencia?.lead_id)
        .filter((id): id is number => typeof id === "number"),
    ),
  ];
  const fichas = new Map<number, FichaDoAuditor>();
  if (leads.length > 0) {
    const { data } = await supabase
      .from("helo_avaliacoes")
      .select("lead_id, media, classe, falhas_criticas")
      .in("lead_id", leads)
      .order("id", { ascending: false });
    for (const a of (data ?? []) as LinhaDeAvaliacao[]) {
      if (fichas.has(a.lead_id)) continue;
      fichas.set(a.lead_id, {
        media: a.media === null ? null : Number(a.media),
        classe: a.classe,
        falhas: (a.falhas_criticas ?? []).filter((f) => f.prova_ok).length,
      });
    }
  }

  return {
    itens: linhas.map((l) => ({
      id: l.id,
      clinicaId: l.clinica_id,
      tipo: l.tipo,
      titulo: l.titulo,
      texto: l.texto,
      status: l.status,
      origem: l.origem,
      leadId: l.evidencia?.lead_id ?? null,
      sinal: l.evidencia?.sinal ?? null,
      aprovadoPor: l.aprovado_por,
      aprovadoEm: l.aprovado_em,
      criadoEm: l.criado_em,
      auditor:
        typeof l.evidencia?.lead_id === "number"
          ? (fichas.get(l.evidencia.lead_id) ?? null)
          : null,
    })),
    clinicas: ((clinicas.data ?? []) as { id: number; nome: string }[])
      .filter((c) => !CLINICAS_DE_TESTE.has(c.id))
      .map((c) => ({ id: c.id, nome: c.nome })),
    falha: null,
  };
}
