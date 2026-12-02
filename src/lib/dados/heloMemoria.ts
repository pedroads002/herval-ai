/**
 * Leitura da memória da Helô para a tela de aprovação. Roda no servidor, com a
 * sessão do próprio usuário: quem não é aprovador recebe zero linhas da RLS
 * (`public.aprova_memoria_helo()`), e a página já barra antes disso.
 */
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import type {
  ClinicaDaMemoria,
  ItemDeMemoria,
  StatusDaMemoria,
  TipoDeMemoria,
} from "@/data/heloMemoria";

type Linha = {
  id: number;
  clinica_id: number | null;
  tipo: TipoDeMemoria;
  titulo: string;
  texto: string;
  exemplo: string | null;
  status: StatusDaMemoria;
  origem: string;
  aprovado_por: string | null;
  aprovado_em: string | null;
  criado_em: string;
};

export async function carregarMemoriaDaHelo(): Promise<{
  itens: ItemDeMemoria[];
  clinicas: ClinicaDaMemoria[];
  falha: string | null;
}> {
  if (!supabaseConfigurado()) {
    return { itens: [], clinicas: [], falha: "O Supabase não está configurado neste ambiente." };
  }
  const supabase = await criarClienteServidor();
  const [memoria, clinicas] = await Promise.all([
    supabase
      .from("helo_memoria")
      .select(
        "id, clinica_id, tipo, titulo, texto, exemplo, status, origem, aprovado_por, aprovado_em, criado_em",
      )
      .order("criado_em", { ascending: false })
      .order("id", { ascending: false }),
    supabase.from("clinicas").select("id, nome").order("nome"),
  ]);

  if (memoria.error) {
    return { itens: [], clinicas: [], falha: `Não deu para ler a memória: ${memoria.error.message}` };
  }

  return {
    itens: ((memoria.data ?? []) as Linha[]).map((l) => ({
      id: l.id,
      clinicaId: l.clinica_id,
      tipo: l.tipo,
      titulo: l.titulo,
      texto: l.texto,
      exemplo: l.exemplo,
      status: l.status,
      origem: l.origem,
      aprovadoPor: l.aprovado_por,
      aprovadoEm: l.aprovado_em,
      criadoEm: l.criado_em,
    })),
    clinicas: ((clinicas.data ?? []) as ClinicaDaMemoria[]).map((c) => ({
      id: c.id,
      nome: c.nome,
    })),
    falha: null,
  };
}
