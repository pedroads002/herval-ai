/**
 * A via de leitura da tela de Atendimento — a primeira parte do painel que lê
 * o banco em vez de arquivo fixo.
 *
 * Por que um módulo separado, e não uma troca dentro de `src/data/`: os
 * arquivos de `src/data/` alimentam Funil, Agenda, Relatórios e Fila de
 * Tarefas ao mesmo tempo, e o banco hoje não tem o que aquelas telas pedem
 * (ligação, agendamento, score, prazo). Trocar a fonte lá embaixo obrigaria a
 * inventar esses campos para as outras telas continuarem de pé — e dado
 * inventado num relatório é pior que relatório fictício declarado.
 *
 * Então o recorte é explícito: só o Atendimento lê daqui, e o que ele mostra
 * existe de verdade.
 *
 * Roda apenas no servidor. Quem chama são os componentes de servidor das rotas
 * `/atendimento` e `/atendimento/[id]`.
 */
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { etapasFunil, type EtapaFunil } from "@/data/leads";
import { lerEmPaginas } from "@/lib/dados/pacientes";
import {
  QUEM_PAUSOU_SEM_NOME,
  horaDaPausa,
  iaEstaPausada,
} from "@/lib/pausaDaIa";
import {
  tiposDeRemetente,
  type FormatoMensagem,
  type Mensagem,
  type StatusEntrega,
  type TipoRemetente,
} from "@/data/mensagens";
import {
  montarFichaDaEstrategia,
  type FichaDaEstrategia,
  type LinhaDaClinica,
  type LinhaDaFaixaDeValor,
} from "@/lib/dados/fichaDaEstrategia";
import { LISTA_DE_CLIENTES_DE_TESTE } from "@/lib/clientesDeTeste";

/**
 * Um lead da tela de Atendimento.
 *
 * É de propósito menor que `Tarefa`: tem só o que esta tela mostra e o banco
 * sabe responder. `Tarefa` carrega regra, ação, score e prazo, que não existem
 * em `leads` — preencher aqueles campos com valor plausível faria a tela
 * mentir com cara de dado real.
 */
export type LeadEmAtendimento = {
  id: number;
  lead: string;
  /** Formatado para leitura: "(51) 96146-8628". */
  telefone: string;
  /**
   * O telefone como está gravado, incluindo o sufixo do WhatsApp.
   *
   * Existe separado porque é ele que vai no envio: a conferência do lado do
   * n8n compara só os dígitos, e o telefone bonito perde o código do país
   * ("(51) 9…" normaliza sem o 55 na frente e não bate com o que está no
   * banco). Quem endereça é o banco; isto aqui é o que o n8n usa para conferir.
   */
  telefoneBruto: string;
  clinicaId: number | null;
  nomeDaClinica: string;
  etapa: EtapaFunil;
  origem: string;
  /** Anúncio que trouxe o lead ("Meta Ads · título"), ou null quando não veio de anúncio. */
  anuncio: string | null;
  /** Há quantos minutos o lead chegou, na convenção de `lib/tempo.ts`. */
  minutosAtras: number;
  /** Se a Helô está pausada neste lead. Ver `lib/pausaDaIa.ts`. */
  iaPausada: boolean;
  /**
   * Quem pausou e quando, para o Log.
   *
   * Nulo quando a IA está ativa — e também quando ela está pausada sem autor
   * registrado, que é a pausa feita pelo n8n antes destas colunas existirem.
   * Por isso é um campo separado de `iaPausada`, e não o que decide a pausa:
   * se decidisse, aquela pausa antiga apareceria na tela como IA ativa.
   */
  pausa: { por: string; minutosAtras: number; horas: string | null } | null;
};

/**
 * Uma mensagem da conversa.
 *
 * É apelido de `Mensagem`, e não um formato próprio, porque as colunas de
 * `mensagens` no banco foram desenhadas contra esse tipo: os três CHECK da
 * tabela (`remetente_tipo`, `formato`, `status`) listam exatamente os mesmos
 * valores. Escrever o formato de novo aqui criaria duas definições do mesmo
 * fato, livres para divergir sem ninguém notar — o contrário da disciplina do
 * projeto. O nome existe só para dizer, em quem lê a tela, de onde o dado vem.
 */
export type MensagemEmAtendimento = Mensagem;

/** Uma nota interna do CRC. */
export type NotaEmAtendimento = {
  id: number;
  leadId: number;
  autor: string;
  minutosAtras: number;
  texto: string;
};

/** Um cliente cadastrado, do jeito que o filtro da tela precisa dele. */
export type ClinicaDoAtendimento = { id: number; nome: string };

export type DadosDoAtendimento = {
  leads: LeadEmAtendimento[];
  mensagens: MensagemEmAtendimento[];
  notas: NotaEmAtendimento[];
  /**
   * Todos os clientes cadastrados, e não só os que aparecem nos leads: o
   * filtro da tela se comporta como o do Funil, onde cliente recém-cadastrado
   * e ainda sem lead nenhum também é uma opção — escolher um deles mostra a
   * lista vazia, que é a resposta certa para "quantas conversas ele tem".
   */
  clinicas: ClinicaDoAtendimento[];
  /**
   * Por que a tela pode estar vazia, quando estiver. Distingue "não há
   * conversa nenhuma" de "não consegui ler o banco" — sem isso as duas
   * situações viram a mesma tela em branco, e a segunda é um defeito.
   */
  falha: string | null;
};

const SEM_DADOS: DadosDoAtendimento = {
  leads: [],
  mensagens: [],
  notas: [],
  clinicas: [],
  falha: null,
};

/** Milissegundos desde um instante, em minutos. Nunca negativo. */
function minutosDesde(iso: string, agora: number) {
  const quando = Date.parse(iso);
  if (Number.isNaN(quando)) return 0;
  return Math.max(0, Math.round((agora - quando) / 60_000));
}

/**
 * "5551961468628@s.whatsapp.net" vira "(51) 96146-8628".
 *
 * O banco guarda o identificador do WhatsApp como ele chega, e é isso que o
 * envio usa. Aqui é só a leitura: o CRC precisa reconhecer o número, não o
 * formato interno do protocolo.
 *
 * A máscara só é aplicada quando o código do país 55 está presente. Sem essa
 * condição, um número de fora com onze dígitos — 14155551234, dos Estados
 * Unidos — virava "(14) 15555-1234": um telefone que não existe, com cara de
 * telefone certo. Mostrar os dígitos crus é feio; mostrar o número errado é
 * defeito, porque o CRC liga para ele.
 *
 * Todo identificador do WhatsApp chega com código de país, então o caminho
 * bonito é o caminho normal — o cru é a exceção.
 */
export function telefoneLegivel(bruto: string) {
  const digitos = (bruto ?? "").replace(/\D/g, "");
  if (!digitos.startsWith("55")) return digitos;

  const nacional = digitos.slice(2);

  if (nacional.length === 11) {
    return `(${nacional.slice(0, 2)}) ${nacional.slice(2, 7)}-${nacional.slice(7)}`;
  }
  if (nacional.length === 10) {
    return `(${nacional.slice(0, 2)}) ${nacional.slice(2, 6)}-${nacional.slice(6)}`;
  }
  return digitos;
}

/**
 * `leads.etapa` é texto livre no banco, e o Funil trabalha com uma lista
 * fechada de dezesseis colunas. Texto que não é nenhuma delas cai em "Leads
 * Recebidos" — a etapa de quem acabou de chegar e ninguém classificou ainda.
 *
 * A alternativa era descartar o lead, e ela foi rejeitada: um lead sumir da
 * tela de atendimento por causa de um texto estranho na etapa é pior que
 * aparecer na primeira coluna.
 */
/**
 * Os dois campos de pausa do lead, a partir da linha do banco.
 *
 * Uma função só porque as duas leituras desta tela — a lista e a conversa —
 * montam o mesmo `LeadEmAtendimento`. Duas cópias desta conversão seriam duas
 * chances de a lista e a conversa discordarem sobre o mesmo lead estar pausado.
 */
function pausaDoLead(linha: LinhaLead, agora: number) {
  const pausada = iaEstaPausada(linha.atendimento_ia);
  const por = (linha.ia_pausada_por ?? "").trim();

  return {
    iaPausada: pausada,
    pausa:
      pausada && linha.ia_pausada_em
        ? {
            por: por || QUEM_PAUSOU_SEM_NOME,
            minutosAtras: minutosDesde(linha.ia_pausada_em, agora),
            horas: horaDaPausa(linha.ia_pausada_em),
          }
        : null,
  };
}

function etapaConhecida(valor: string | null): EtapaFunil {
  const etapa = (valor ?? "").trim();
  return (etapasFunil as string[]).includes(etapa)
    ? (etapa as EtapaFunil)
    : "Leads Recebidos";
}

function remetenteConhecido(valor: string | null): TipoRemetente {
  const tipo = (valor ?? "").trim();
  return (tiposDeRemetente as string[]).includes(tipo)
    ? (tipo as TipoRemetente)
    : "Lead";
}

const formatos: FormatoMensagem[] = [
  "texto",
  "audio",
  "imagem",
  "video",
  "reacao",
];

function formatoConhecido(valor: string | null): FormatoMensagem {
  const formato = (valor ?? "").trim();
  return (formatos as string[]).includes(formato)
    ? (formato as FormatoMensagem)
    : "texto";
}

const statusValidos: StatusEntrega[] = ["enviada", "entregue", "lida"];

function statusConhecido(valor: string | null): StatusEntrega | undefined {
  const status = (valor ?? "").trim();
  return (statusValidos as string[]).includes(status)
    ? (status as StatusEntrega)
    : undefined;
}

type LinhaLead = {
  id: number;
  nome: string | null;
  telefone: string | null;
  clinica_id: number | null;
  especialidade_interesse_id?: number | null;
  etapa: string | null;
  origem: string | null;
  canal_aquisicao?: string | null;
  ad_headline?: string | null;
  criado_em: string;
  atendimento_ia?: string | null;
  ia_pausada_em?: string | null;
  ia_pausada_por?: string | null;
};

/** "Meta Ads · título do anúncio" para o lead vindo de anúncio; null nos demais. */
function anuncioDoLead(linha: {
  canal_aquisicao?: string | null;
  ad_headline?: string | null;
}): string | null {
  const canal = (linha.canal_aquisicao ?? "").trim();
  if (canal !== "Meta Ads" && canal !== "Google Ads") return null;
  const titulo = (linha.ad_headline ?? "").trim();
  return titulo ? `${canal} · ${titulo}` : canal;
}

type LinhaMensagem = {
  id: number;
  lead_id: number;
  remetente_tipo: string | null;
  remetente_nome: string | null;
  formato: string | null;
  texto: string | null;
  regra: string | null;
  status: string | null;
  criado_em: string;
};

type LinhaNota = {
  id: number;
  lead_id: number;
  autor_nome: string | null;
  texto: string;
  criado_em: string;
};

/**
 * Carrega a tela de Atendimento inteira: os leads, a conversa de cada um e as
 * notas.
 *
 * **Todo lead com mensagem aparece, inclusive quem mandou uma só e não foi
 * respondido.** Essa é a diferença que a operação pediu: a trava 2 do cérebro
 * manda a Helô ficar calada na primeiríssima mensagem justamente para um
 * humano responder — se a tela só mostrasse conversa já em andamento, esse
 * lead ficaria invisível exatamente no momento em que ele é urgente.
 *
 * Também aparece lead sem mensagem nenhuma: ele chegou e ninguém falou com
 * ele, o que é a fila mais antiga que existe.
 *
 * As três consultas vão juntas em vez de uma por lead. A conversa é varrida
 * uma vez e indexada na tela, como já era com o dado de exemplo.
 *
 * `clinicaId` filtra `leads` já na consulta, não só pelo RLS: para o acesso
 * cliente, ler só a própria clínica (em vez de confiar inteiramente na
 * política de linha para descartar o resto depois) reduz o volume antes de a
 * política ter que avaliar cada linha. `null` lê todas (Herval).
 */
export async function carregarAtendimento(
  clinicaId: number | null = null,
): Promise<DadosDoAtendimento> {
  if (!supabaseConfigurado()) {
    return {
      ...SEM_DADOS,
      falha: "O Supabase não está configurado neste ambiente.",
    };
  }

  const supabase = await criarClienteServidor();

  const [respostaLeads, respostaMensagens, respostaNotas, respostaClinicas] =
    await Promise.all([
      (() => {
        const consulta = supabase
          .from("leads")
          .select(
            "id, nome, telefone, clinica_id, etapa, origem, canal_aquisicao, ad_headline, criado_em, atendimento_ia, ia_pausada_em, ia_pausada_por",
          )
          .order("criado_em", { ascending: false });
        return clinicaId === null
          ? consulta
          : consulta.eq("clinica_id", clinicaId);
      })(),
      // Em páginas: o PostgREST devolve no máximo mil linhas por pedido, e a
      // base já passou disso. Lida de uma vez só, a tela recebia só as mil
      // mensagens mais antigas e as conversas recentes apareciam sem fala.
      lerEmPaginas<LinhaMensagem>((de, ate) =>
        supabase
          .from("mensagens")
          .select(
            "id, lead_id, remetente_tipo, remetente_nome, formato, texto, regra, status, criado_em",
          )
          .order("criado_em", { ascending: true })
          .order("id", { ascending: true })
          .range(de, ate),
        100_000,
      ),
      supabase
        .from("notas")
        .select("id, lead_id, autor_nome, texto, criado_em")
        .order("criado_em", { ascending: false }),
      supabase
        .from("clinicas")
        .select("id, nome")
        .not("id", "in", LISTA_DE_CLIENTES_DE_TESTE),
    ]);

  // Leads e mensagens são a tela. Se qualquer uma das duas falhar, é melhor
  // dizer que não deu para ler do que mostrar meia conversa como se fosse a
  // conversa toda.
  const erro = respostaLeads.error?.message ?? respostaMensagens.erro;
  if (erro) {
    return {
      ...SEM_DADOS,
      falha: `Não deu para ler as conversas: ${erro}`,
    };
  }

  // Notas e clínicas não seguram a tela. Se a tabela de notas ainda não tiver
  // sido criada no banco, a conversa continua aparecendo sem elas.
  const nomesDeClinica = new Map<number, string>(
    (respostaClinicas.data ?? []).map((c) => [c.id as number, String(c.nome)]),
  );

  const agora = Date.now();

  const leads = ((respostaLeads.data ?? []) as LinhaLead[]).map((linha) => {
    const bruto = linha.telefone ?? "";
    return {
      id: linha.id,
      lead: (linha.nome ?? "").trim() || "Sem nome",
      telefone: telefoneLegivel(bruto),
      telefoneBruto: bruto,
      clinicaId: linha.clinica_id,
      nomeDaClinica:
        (linha.clinica_id !== null
          ? nomesDeClinica.get(linha.clinica_id)
          : null) ?? "Clínica não informada",
      etapa: etapaConhecida(linha.etapa),
      origem: (linha.origem ?? "").trim() || "Origem não informada",
      anuncio: anuncioDoLead(linha),
      minutosAtras: minutosDesde(linha.criado_em, agora),
      ...pausaDoLead(linha, agora),
    } satisfies LeadEmAtendimento;
  });

  const mensagens = respostaMensagens.linhas.map(
    (linha) => {
      const nome = (linha.remetente_nome ?? "").trim();
      return {
        id: linha.id,
        leadId: linha.lead_id,
        remetente: {
          tipo: remetenteConhecido(linha.remetente_tipo),
          ...(nome === "" ? {} : { nome }),
        },
        formato: formatoConhecido(linha.formato),
        minutosAtras: minutosDesde(linha.criado_em, agora),
        // Mídia sem legenda chega com texto vazio, e é assim que fica: quem
        // decide o rótulo da bolha é `textoVisivel`, na exibição.
        texto: linha.texto ?? "",
        ...(linha.regra ? { regra: linha.regra } : {}),
        ...(statusConhecido(linha.status)
          ? { status: statusConhecido(linha.status) }
          : {}),
      } satisfies MensagemEmAtendimento;
    },
  );

  const notas = ((respostaNotas.data ?? []) as LinhaNota[]).map((linha) => ({
    id: linha.id,
    leadId: linha.lead_id,
    autor: (linha.autor_nome ?? "").trim() || "Equipe",
    minutosAtras: minutosDesde(linha.criado_em, agora),
    texto: linha.texto,
  }));

  // Ordem de nome, e não de id: o filtro é uma lista para ler — mesma regra
  // que o funil usa na lista de clientes dele.
  const clinicas = Array.from(nomesDeClinica, ([id, nome]) => ({
    id,
    nome,
  })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  return { leads, mensagens, notas, clinicas, falha: null };
}

/**
 * As colunas de `clinicas` que a aba Clínica do Atendimento mostra.
 *
 * Um subconjunto de `CAMPOS_DA_FICHA` (em `estrategiaDoCliente.ts`): esta tela
 * não edita a Estratégia do Cliente, só mostra os blocos que o CRC precisa ver
 * no meio de uma conversa — os campos de Objetivo e Comunicação ficam de fora
 * de propósito, porque não aparecem em lugar nenhum da aba.
 */
const CAMPOS_DA_CLINICA_NO_ATENDIMENTO =
  "id, nome, cidade, endereco, horario_funcionamento, descricao, " +
  "tem_avaliacao_inicial, tipo_avaliacao, avaliacao_gratuita, " +
  "avaliacao_valor, avaliacao_abate_procedimento, formas_pagamento, " +
  "parcelamento, convenios, classe_economica, faixa_etaria_de, " +
  "faixa_etaria_ate, principais_dores";

/**
 * Uma especialidade que a clínica deste lead atende.
 *
 * Sem valor. Preço fechado não existe em nenhum campo do sistema; a única forma
 * de valor que existe é a faixa de valor médio aproximado, que fica em
 * `clinica_especialidades` e aparece só no bloco Comercial da Estratégia do
 * Cliente. Nada nesta leitura toca naquela tabela. Ver
 * `especialidadesDaClinica`.
 */
export type EspecialidadeDaClinica = {
  id: number;
  nome: string;
  duracaoMinutos: number;
  /** Se é a que o lead disse ter interesse. */
  doInteresseDoLead: boolean;
};

export type ConversaDoLead = {
  lead: LeadEmAtendimento | null;
  mensagens: MensagemEmAtendimento[];
  notas: NotaEmAtendimento[];
  clinica: FichaDaEstrategia | null;
  especialidades: EspecialidadeDaClinica[];
  falha: string | null;
};

/**
 * Os procedimentos que a clínica atende: a união do que a equipe dela realiza.
 *
 * Não sai de `clinica_especialidades`. Aquela tabela guarda a faixa de valor
 * médio por procedimento, e só isso: quem escreve nela é o bloco Comercial da
 * Estratégia do Cliente. Quais procedimentos a clínica atende já está gravado,
 * procedimento por procedimento, no cadastro de cada profissional.
 * Derivar daí é o que não desatualiza: cadastrar alguém novo já muda a lista,
 * sem depender de alguém lembrar de uma segunda tela.
 *
 * Fora da conta: pessoa inativa e unidade inativa. Oferecer procedimento que
 * ninguém disponível realiza é o que a trava 3 existe para impedir na conversa,
 * e a tela não deve contradizer a trava. Procedimento desativado no catálogo
 * também fica fora, pelo mesmo motivo.
 *
 * Devolve `{ data, error }` para entrar no mesmo `Promise.all` das outras
 * leituras. São duas idas ao banco porque a segunda depende da primeira: para
 * saber os procedimentos da equipe é preciso saber quem é a equipe.
 */
export async function especialidadesDaClinica(
  supabase: Awaited<ReturnType<typeof criarClienteServidor>>,
  clinicaId: number | null,
): Promise<{
  data: { id: number; nome: string; duracao_minutos: number }[] | null;
  error: { message: string } | null;
}> {
  if (clinicaId === null) return { data: null, error: null };

  const { data: vinculos, error: erroDosVinculos } = await supabase
    .from("profissional_unidades")
    .select(
      "profissional_id, profissionais!inner(ativo), unidades!inner(clinica_id, ativa)",
    )
    .eq("unidades.clinica_id", clinicaId)
    .eq("unidades.ativa", true)
    .eq("profissionais.ativo", true);

  if (erroDosVinculos) return { data: null, error: erroDosVinculos };

  const pessoaIds = [
    ...new Set((vinculos ?? []).map((v) => v.profissional_id)),
  ];

  if (pessoaIds.length === 0) return { data: [], error: null };

  const { data: linhas, error } = await supabase
    .from("profissional_especialidades")
    .select("especialidades!inner(id, nome, duracao_minutos, ativa)")
    .in("profissional_id", pessoaIds)
    .eq("especialidades.ativa", true);

  if (error) return { data: null, error };

  /**
   * O join volta como `{ especialidades: {...} }`. A biblioteca tipa o lado do
   * join de forma larga, e descrever o formato do PostgREST aqui dentro
   * ficaria desatualizado na primeira mudança da consulta. Os campos são
   * conferidos um a um abaixo.
   */
  type LinhaEspecialidade = {
    especialidades: {
      id: number;
      nome: string;
      duracao_minutos: number;
    } | null;
  };

  // Duas pessoas que fazem o mesmo procedimento devolvem duas linhas, e a
  // clínica atende aquilo uma vez só.
  const porId = new Map<
    number,
    { id: number; nome: string; duracao_minutos: number }
  >();

  for (const linha of (linhas ?? []) as unknown as LinhaEspecialidade[]) {
    const e = linha.especialidades;
    if (e !== null) porId.set(e.id, e);
  }

  return { data: [...porId.values()], error: null };
}

/**
 * Carrega um lead só, com a conversa, as notas e a ficha da clínica.
 *
 * Existe separado de `carregarAtendimento` de propósito: a lista precisa de
 * todos os leads e de nada além do último turno de fala, e a conversa precisa
 * de um lead e de tudo sobre ele. Uma função que servisse às duas telas leria
 * demais para uma e de menos para a outra.
 *
 * `lead: null` sem `falha` quer dizer que o id não existe no banco — o caso de
 * quem chega aqui por um card do Funil, que ainda usa dado de exemplo. É
 * situação normal, não defeito, e a tela explica isso em vez de dar erro.
 */
export async function carregarConversa(
  leadId: number,
): Promise<ConversaDoLead> {
  const vazio: ConversaDoLead = {
    lead: null,
    mensagens: [],
    notas: [],
    clinica: null,
    especialidades: [],
    falha: null,
  };

  if (!Number.isInteger(leadId) || leadId <= 0) return vazio;

  if (!supabaseConfigurado()) {
    return {
      ...vazio,
      falha: "O Supabase não está configurado neste ambiente.",
    };
  }

  const supabase = await criarClienteServidor();

  const { data: linhaLead, error: erroLead } = await supabase
    .from("leads")
    .select(
      "id, nome, telefone, clinica_id, especialidade_interesse_id, etapa, origem, canal_aquisicao, ad_headline, criado_em, atendimento_ia, ia_pausada_em, ia_pausada_por",
    )
    .eq("id", leadId)
    .maybeSingle();

  if (erroLead) {
    return { ...vazio, falha: `Não deu para ler o lead: ${erroLead.message}` };
  }
  if (!linhaLead) return vazio;

  const lidoLead = linhaLead as LinhaLead;

  const [
    respostaMensagens,
    respostaNotas,
    respostaClinica,
    respostaEspecialidades,
    respostaFaixas,
  ] = await Promise.all([
    supabase
      .from("mensagens")
      .select(
        "id, lead_id, remetente_tipo, remetente_nome, formato, texto, regra, status, criado_em",
      )
      .eq("lead_id", leadId)
      .order("criado_em", { ascending: true }),
    supabase
      .from("notas")
      .select("id, lead_id, autor_nome, texto, criado_em")
      .eq("lead_id", leadId)
      .order("criado_em", { ascending: false }),
    lidoLead.clinica_id === null
      ? Promise.resolve({ data: null, error: null })
      : supabase
          .from("clinicas")
          .select(CAMPOS_DA_CLINICA_NO_ATENDIMENTO)
          .eq("id", lidoLead.clinica_id)
          .maybeSingle(),
    especialidadesDaClinica(supabase, lidoLead.clinica_id),
    // As faixas de valor médio moram em `clinica_especialidades`, não em
    // `clinicas` — mesma leitura separada que `estrategiaDoCliente.ts` faz.
    // Falhar aqui não derruba a conversa: a ficha abre com valor em branco.
    lidoLead.clinica_id === null
      ? Promise.resolve({ data: [] as LinhaDaFaixaDeValor[], error: null })
      : supabase
          .from("clinica_especialidades")
          .select("especialidade_id, valor_medio_de, valor_medio_ate")
          .eq("clinica_id", lidoLead.clinica_id),
  ]);

  if (respostaMensagens.error) {
    return {
      ...vazio,
      falha: `Não deu para ler a conversa: ${respostaMensagens.error.message}`,
    };
  }

  const agora = Date.now();
  const linhaDaClinica =
    respostaClinica.data as unknown as LinhaDaClinica | null;
  const clinica = linhaDaClinica
    ? montarFichaDaEstrategia(linhaDaClinica, respostaFaixas.data ?? [])
    : null;

  const especialidades = (respostaEspecialidades.data ?? [])
    .map(
      (e) =>
        ({
          id: e.id,
          nome: e.nome,
          duracaoMinutos: e.duracao_minutos,
          doInteresseDoLead:
            lidoLead.especialidade_interesse_id != null &&
            lidoLead.especialidade_interesse_id === e.id,
        }) satisfies EspecialidadeDaClinica,
    )
    // A de interesse do lead primeiro: é a que o CRC vai querer ver antes de
    // qualquer outra ao abrir o atendimento.
    .sort((a, b) => {
      if (a.doInteresseDoLead !== b.doInteresseDoLead) {
        return a.doInteresseDoLead ? -1 : 1;
      }
      return a.nome.localeCompare(b.nome, "pt-BR");
    });

  const bruto = lidoLead.telefone ?? "";

  return {
    especialidades,
    lead: {
      id: lidoLead.id,
      lead: (lidoLead.nome ?? "").trim() || "Sem nome",
      telefone: telefoneLegivel(bruto),
      telefoneBruto: bruto,
      clinicaId: lidoLead.clinica_id,
      nomeDaClinica: clinica?.nome ?? "Clínica não informada",
      etapa: etapaConhecida(lidoLead.etapa),
      origem: (lidoLead.origem ?? "").trim() || "Origem não informada",
      anuncio: anuncioDoLead(lidoLead),
      minutosAtras: minutosDesde(lidoLead.criado_em, agora),
      ...pausaDoLead(lidoLead, agora),
    },
    mensagens: ((respostaMensagens.data ?? []) as LinhaMensagem[]).map(
      (linha) => {
        const nome = (linha.remetente_nome ?? "").trim();
        return {
          id: linha.id,
          leadId: linha.lead_id,
          remetente: {
            tipo: remetenteConhecido(linha.remetente_tipo),
            ...(nome === "" ? {} : { nome }),
          },
          formato: formatoConhecido(linha.formato),
          minutosAtras: minutosDesde(linha.criado_em, agora),
          texto: linha.texto ?? "",
          ...(linha.regra ? { regra: linha.regra } : {}),
          ...(statusConhecido(linha.status)
            ? { status: statusConhecido(linha.status) }
            : {}),
        } satisfies MensagemEmAtendimento;
      },
    ),
    // Notas não seguram a tela: se a leitura falhar, a conversa continua.
    notas: ((respostaNotas.data ?? []) as LinhaNota[]).map((linha) => ({
      id: linha.id,
      leadId: linha.lead_id,
      autor: (linha.autor_nome ?? "").trim() || "Equipe",
      minutosAtras: minutosDesde(linha.criado_em, agora),
      texto: linha.texto,
    })),
    clinica,
    falha: null,
  };
}
