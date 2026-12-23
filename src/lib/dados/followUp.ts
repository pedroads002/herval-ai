/**
 * A via de leitura dos textos de follow-up (régua de automação).
 *
 * `follow_up_mensagens` guarda cada "bolha" que o n8n manda quando o lead fica
 * sem responder — sete etapas (F1 a F7), em `ordem`. `clinica_id` nulo é o texto
 * padrão. Quando uma clínica tem linhas numa etapa, o n8n usa SÓ as dela naquela
 * etapa; nas etapas em que ela não tem nada, vale o padrão (ver o nó "Buscar
 * bolhas" do `Helô - Escada de follow-up`). Por isso aqui cada etapa de uma
 * clínica é "própria" (tem linha dela) ou "herdada" (usa o padrão).
 *
 * Roda apenas no servidor. Tipos e a lista de etapas moraram para
 * `data/followUp.ts`, que não importa nada de servidor — ver o comentário lá.
 */
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { LISTA_DE_CLIENTES_DE_TESTE } from "@/lib/clientesDeTeste";
import {
  ETAPAS_DE_FOLLOW_UP,
  type ClinicaDaRegua,
  type EtapaDeFollowUp,
  type MensagemFollowUp,
  type TipoDeMensagemFollowUp,
} from "@/data/followUp";

type LinhaDeFollowUp = {
  id: number;
  clinica_id: number | null;
  etapa: string;
  ordem: number;
  delay_segundos: number;
  texto: string;
  tipo: string | null;
  midia_url: string | null;
};

const CAMPOS_DO_FOLLOW_UP =
  "id, clinica_id, etapa, ordem, delay_segundos, texto, tipo, midia_url";

export type GrupoPorEtapa = Record<EtapaDeFollowUp, MensagemFollowUp[]>;

export type DadosDoFollowUp = {
  clinicas: ClinicaDaRegua[];
  /** A clínica aberta no filtro; nulo = o texto padrão, de todas. */
  clinicaEscolhida: number | null;
  /** As mensagens padrão, já agrupadas por etapa e em ordem. */
  padrao: GrupoPorEtapa;
  /** As mensagens da clínica escolhida; nulo quando o padrão está aberto. */
  propria: GrupoPorEtapa | null;
  falha: string | null;
};

function etapaValida(valor: string): EtapaDeFollowUp {
  return (ETAPAS_DE_FOLLOW_UP as string[]).includes(valor)
    ? (valor as EtapaDeFollowUp)
    : "F1";
}

function tipoValido(valor: string | null): TipoDeMensagemFollowUp {
  return valor === "audio" || valor === "imagem" ? valor : "texto";
}

function linhaParaMensagem(linha: LinhaDeFollowUp): MensagemFollowUp {
  return {
    id: linha.id,
    etapa: etapaValida(linha.etapa),
    ordem: linha.ordem,
    texto: linha.texto,
    delaySegundos: linha.delay_segundos,
    tipo: tipoValido(linha.tipo),
    // Os áudios antigos guardam só o nome do arquivo no R2 (sem endereço):
    // esses não têm o que mostrar nem trocar pelo painel.
    midiaUrl: linha.midia_url?.startsWith("http") ? linha.midia_url : null,
  };
}

function grupoVazio(): GrupoPorEtapa {
  return { F1: [], F2: [], F3: [], F4: [], F5: [], F6: [], F7: [] };
}

const SEM_DADOS: DadosDoFollowUp = {
  clinicas: [],
  clinicaEscolhida: null,
  padrao: grupoVazio(),
  propria: null,
  falha: null,
};

/**
 * @param escolha O id da clínica do filtro, ou "padrao" para o texto de todas.
 */
export async function carregarFollowUp(
  escolha: number | "padrao",
): Promise<DadosDoFollowUp> {
  if (!supabaseConfigurado()) {
    return {
      ...SEM_DADOS,
      falha: "O Supabase não está configurado neste ambiente.",
    };
  }

  const supabase = await criarClienteServidor();

  const { data: clinicasCruas, error: erroDasClinicas } = await supabase
    .from("clinicas")
    .select("id, nome, nome_exibicao")
    .eq("ativa", true)
    .not("id", "in", LISTA_DE_CLIENTES_DE_TESTE)
    .order("nome", { ascending: true });
  if (erroDasClinicas) {
    return {
      ...SEM_DADOS,
      falha: `Não deu para ler as clínicas: ${erroDasClinicas.message}`,
    };
  }

  const clinicas: ClinicaDaRegua[] = (
    (clinicasCruas ?? []) as {
      id: number;
      nome: string | null;
      nome_exibicao: string | null;
    }[]
  ).map((c) => ({
    id: c.id,
    nome:
      (c.nome ?? "").trim() ||
      (c.nome_exibicao ?? "").trim() ||
      `Clínica ${c.id}`,
  }));

  // Uma clínica fora da lista (inativa, de teste ou que não existe) não abre.
  const clinicaEscolhida =
    escolha !== "padrao" && clinicas.some((c) => c.id === escolha)
      ? escolha
      : null;

  let consulta = supabase
    .from("follow_up_mensagens")
    .select(CAMPOS_DO_FOLLOW_UP)
    .order("etapa", { ascending: true })
    .order("ordem", { ascending: true });
  consulta =
    clinicaEscolhida === null
      ? consulta.is("clinica_id", null)
      : consulta.or(`clinica_id.is.null,clinica_id.eq.${clinicaEscolhida}`);

  const { data, error } = await consulta;
  if (error) {
    return {
      ...SEM_DADOS,
      clinicas,
      falha: `Não deu para ler os textos de follow-up: ${error.message}`,
    };
  }

  const padrao = grupoVazio();
  const propria = clinicaEscolhida === null ? null : grupoVazio();
  for (const linha of data as LinhaDeFollowUp[]) {
    const mensagem = linhaParaMensagem(linha);
    if (linha.clinica_id === null) padrao[mensagem.etapa].push(mensagem);
    else if (propria) propria[mensagem.etapa].push(mensagem);
  }

  return { clinicas, clinicaEscolhida, padrao, propria, falha: null };
}
