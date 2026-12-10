import { criarClienteServidor } from "@/lib/supabase/servidor";

/**
 * "Métricas" do próprio `colaborador_crc": a contagem das próprias ações
 * registradas em `colaborador_atividades` (incremento 7), por tipo, nos
 * últimos `dias`.
 *
 * É desempenho individual, não indicador de clínica (isso já existe em
 * `/visao-geral` e `/relatorios`, que o CRC também acessa). Não soma
 * comparecimento, venda nem nenhum número comercial — só quantas vezes o
 * próprio colaborador moveu etapa, marcou consulta, decidiu tarefa etc.
 *
 * A leitura é via RLS normal (cliente da sessão, não `service_role`): a
 * policy "Colaborador le a propria atividade" só libera `usuario_id =
 * auth.uid()`, então filtrar por `usuarioId` aqui é redundante com o banco de
 * propósito — se a policy um dia mudar, a consulta continua pedindo só a
 * própria linha.
 */
export type MetricasDoColaborador = {
  porTipo: { tipoAcao: string; quantidade: number }[];
  total: number;
  dias: number;
  falha?: string;
};

const TIPOS_CONHECIDOS: Record<string, string> = {
  etapa_alterada: "Etapas movidas",
  consulta_marcada: "Consultas marcadas",
  consulta_remarcada: "Consultas remarcadas",
  consulta_desfecho: "Desfechos de consulta registrados",
  tarefa_criada: "Tarefas criadas",
  tarefa_decidida: "Tarefas decididas",
  nota_criada: "Notas registradas",
  mensagem_enviada: "Mensagens enviadas",
};

function rotuloDoTipo(tipoAcao: string): string {
  return TIPOS_CONHECIDOS[tipoAcao] ?? tipoAcao;
}

const TETO_DE_LINHAS = 5000;

export async function carregarMetricasDoColaborador(
  usuarioId: string,
  clinicaId: number | null,
  dias = 30,
): Promise<MetricasDoColaborador> {
  const supabase = await criarClienteServidor();

  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();

  let consulta = supabase
    .from("colaborador_atividades")
    .select("tipo_acao")
    .eq("usuario_id", usuarioId)
    .gte("criado_em", desde)
    // Só a própria ação comercial (ver `TIPOS_CONHECIDOS`). `vinculo_concedido`/
    // `vinculo_revogado` também caem nesta tabela (gravados pelas rotas de
    // admin em `/api/admin/colaboradores`), mas são decisão da Herval sobre o
    // colaborador, não algo que ele fez — contá-los aqui gerava "Total: 1" e um
    // tipo sem rótulo amigável para um CRC recém-vinculado sem nenhum
    // atendimento ainda, o que não é o propósito desta tela.
    .in("tipo_acao", Object.keys(TIPOS_CONHECIDOS))
    .limit(TETO_DE_LINHAS);

  if (clinicaId !== null) {
    consulta = consulta.eq("clinica_id", clinicaId);
  }

  const { data, error } = await consulta;

  if (error) {
    return {
      porTipo: [],
      total: 0,
      dias,
      falha: "Não foi possível carregar as métricas agora.",
    };
  }

  const contagem = new Map<string, number>();
  for (const linha of data ?? []) {
    contagem.set(linha.tipo_acao, (contagem.get(linha.tipo_acao) ?? 0) + 1);
  }

  const porTipo = Array.from(contagem.entries())
    .map(([tipoAcao, quantidade]) => ({
      tipoAcao: rotuloDoTipo(tipoAcao),
      quantidade,
    }))
    .sort((a, b) => b.quantidade - a.quantidade);

  return {
    porTipo,
    total: data?.length ?? 0,
    dias,
  };
}
