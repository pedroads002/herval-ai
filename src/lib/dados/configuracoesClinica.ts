import { criarClienteServidor } from "@/lib/supabase/servidor";

/**
 * "Configurações da clínica" para o `colaborador_crc`, em modo só leitura.
 *
 * Não existe tela equivalente para `cliente_admin` hoje (ele também não edita
 * a própria clínica) — isto não é uma versão recortada de uma tela existente,
 * é uma tela nova, estritamente leitura, que mostra o que a RLS já libera
 * para o CRC em `clinicas` e `unidades` (ver `clinica_vinculada_ao_colaborador`
 * e `unidade_vinculada_ao_colaborador`, em `supabase/colaboradores-crc.sql`).
 *
 * Fica fora, de propósito: `clinica_especialidades` (faixa de valor/política
 * de atendimento) — o CRC não tem SELECT liberado ali hoje; mostrar isso
 * exigiria uma nova policy, decisão separada desta tela.
 */
export type ConfiguracoesDaClinica = {
  clinica: {
    nome: string;
    nomeExibicao: string | null;
    responsavelPrincipal: string | null;
    areaAtuacao: string | null;
    whatsapp: string | null;
    email: string | null;
    instagram: string | null;
    cidade: string | null;
    estado: string | null;
    endereco: string | null;
    descricao: string | null;
    horarioFuncionamento: string | null;
    ativa: boolean;
  } | null;
  unidades: {
    id: number;
    nome: string;
    endereco: string | null;
    cidade: string | null;
    ativa: boolean;
  }[];
  falha?: string;
};

export async function carregarConfiguracoesDaClinica(
  clinicaId: number,
): Promise<ConfiguracoesDaClinica> {
  const supabase = await criarClienteServidor();

  const [respostaClinica, respostaUnidades] = await Promise.all([
    supabase
      .from("clinicas")
      .select(
        "nome, nome_exibicao, responsavel_principal, area_atuacao, whatsapp, email, instagram, cidade, estado, endereco, descricao, horario_funcionamento, ativa",
      )
      .eq("id", clinicaId)
      .maybeSingle(),
    supabase
      .from("unidades")
      .select("id, nome, endereco, cidade, ativa")
      .eq("clinica_id", clinicaId)
      .order("nome", { ascending: true }),
  ]);

  if (respostaClinica.error || respostaUnidades.error) {
    return {
      clinica: null,
      unidades: [],
      falha: "Não foi possível carregar os dados da clínica agora.",
    };
  }

  const linha = respostaClinica.data;

  return {
    clinica: linha
      ? {
          nome: linha.nome,
          nomeExibicao: linha.nome_exibicao,
          responsavelPrincipal: linha.responsavel_principal,
          areaAtuacao: linha.area_atuacao,
          whatsapp: linha.whatsapp,
          email: linha.email,
          instagram: linha.instagram,
          cidade: linha.cidade,
          estado: linha.estado,
          endereco: linha.endereco,
          descricao: linha.descricao,
          horarioFuncionamento: linha.horario_funcionamento,
          ativa: linha.ativa,
        }
      : null,
    unidades: respostaUnidades.data ?? [],
  };
}
