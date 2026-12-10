/**
 * A via de leitura do Funil.
 *
 * Até aqui esta tela lia um arquivo fixo no código — e esse arquivo estava
 * vazio, então o quadro mostrava dezesseis colunas em branco para todo mundo,
 * enquanto os leads de verdade estavam no banco. Mover um card mexia só na
 * memória do navegador e recarregar a página desfazia o movimento.
 *
 * Por que um módulo separado, e não uma troca dentro de `src/data/`: pelo mesmo
 * motivo de `dados/atendimento.ts`. Os arquivos de `src/data/` alimentam Visão
 * Geral, Relatórios e Fila de Tarefas ao mesmo tempo, e o banco não tem o que
 * aquelas telas pedem — score, prazo, regra disparada, ligação. Trocar a fonte lá
 * embaixo obrigaria a inventar esses campos para elas continuarem de pé, e número
 * inventado num relatório é pior que relatório fictício declarado. Então o recorte
 * é explícito: só o Funil lê daqui, e o que ele mostra existe de verdade.
 *
 * O que ficou de fora do card, e por quê: "IA / Humano" e o destaque de alerta
 * humano. Não são informação do lead, são informação da Fila de Tarefas — não
 * existem em `leads` e não teriam como existir sem alguém escolher um valor
 * plausível. Um selo desses mentindo com cara de dado real é pior que selo
 * nenhum.
 *
 * A conversão de cada linha em card mora em `linhaDoFunil.ts`, onde pode ser
 * conferida sem sessão nem banco.
 *
 * Roda apenas no servidor.
 */
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import {
  montarLeadDoFunil,
  type ClienteDoFunil,
  type LeadDoFunil,
  type LinhaDeLead,
  contarRemarcacoesPorLead,
} from "@/lib/dados/linhaDoFunil";
import { lerEmPaginas } from "@/lib/supabase/lerEmPaginas";
import { LISTA_DE_CLIENTES_DE_TESTE } from "@/lib/clientesDeTeste";

export type { LeadDoFunil, ClienteDoFunil };

export type DadosDoFunil = {
  leads: LeadDoFunil[];
  /** Para o filtro de cliente do quadro, em ordem de nome. */
  clientes: ClienteDoFunil[];
  falha: string | null;
  aviso: string | null;
};

/** Ver o mesmo raciocínio em `dados/agenda.ts`. */
const TETO_DE_LINHAS = 1000;

const SEM_DADOS: DadosDoFunil = {
  leads: [],
  clientes: [],
  falha: null,
  aviso: null,
};

const CAMPOS_DO_LEAD =
  "id, nome, telefone, etapa, origem, criado_em, motivo_perda, clinica_id";

/**
 * `clinicaId` filtra `leads` já na consulta, além do RLS — necessário para o
 * `colaborador_crc` vinculado a mais de uma clínica (RLS por si só deixaria
 * ver as duas misturadas; aqui ele vê só a que escolheu no seletor). `null`
 * é "sem filtro além do RLS": comportamento de sempre para a Herval (vê
 * todas, com o seletor do quadro) e para cliente (RLS já restringe à
 * própria clínica, então o filtro explícito seria redundante, não incorreto).
 */
export async function carregarFunil(
  clinicaId: number | null = null,
): Promise<DadosDoFunil> {
  if (!supabaseConfigurado()) {
    return {
      ...SEM_DADOS,
      falha: "O Supabase não está configurado neste ambiente.",
    };
  }

  const supabase = await criarClienteServidor();

  // As cinco leituras não dependem uma da outra.
  const [
    respostaDosLeads,
    respostaDasFaltas,
    respostaDosClientes,
    respostaDasVendas,
    respostaDosEventosDeEtapa,
  ] = await Promise.all([
      lerEmPaginas<LinhaDeLead>((de, ate) => {
        let consulta = supabase
          .from("leads")
          .select(CAMPOS_DO_LEAD)
          // Clínicas de teste fora, mas o lead sem clínica (órfão) continua: o
          // seletor "sem cliente" existe para ele aparecer.
          .or(`clinica_id.is.null,clinica_id.not.in.${LISTA_DE_CLIENTES_DE_TESTE}`);
        if (clinicaId !== null) consulta = consulta.eq("clinica_id", clinicaId);
        return consulta
          .order("criado_em", { ascending: false })
          .order("id", { ascending: false })
          .range(de, ate);
      }),
      // A remarcação não é um contador guardado: sai das consultas do lead
      // (consulta marcada depois de falta ou cancelamento). Contador solto é o
      // que começa a discordar do que de fato aconteceu.
      lerEmPaginas<{ id: number; lead_id: number; status: string; criado_em: string }>(
        (de, ate) =>
          supabase
            .from("agendamentos")
            .select("id, lead_id, status, criado_em")
            .order("criado_em", { ascending: false })
            .order("id", { ascending: false })
            .range(de, ate),
      ),
      supabase
        .from("clinicas")
        .select("id, nome")
        .not("id", "in", LISTA_DE_CLIENTES_DE_TESTE)
        .limit(TETO_DE_LINHAS),
      // O valor vendido de cada card. Sem teto de 1000: uma clínica com muitas
      // vendas não pode ter o total cortado em silêncio.
      supabase.from("vendas").select("lead_id, valor").limit(20000),
      // Quando cada lead entrou na etapa em que está — é o que o filtro
      // "Este mês"/"Chegaram hoje" passa a usar, em vez da chegada do lead.
      // Em páginas, como `leads`/`agendamentos` acima: o Supabase devolve no
      // máximo mil linhas por pedido, e um `.limit(20000)` sem paginar ficava
      // só com as primeiras mil (sem `order`, as mais antigas) — cortando
      // fora os eventos recentes e fazendo o filtro cair de volta no
      // `criado_em`, o próprio bug que esta leitura deveria corrigir.
      lerEmPaginas<{ lead_id: number; para_etapa: string; criado_em: string }>(
        (de, ate) =>
          supabase
            .from("lead_etapa_eventos")
            .select("lead_id, para_etapa, criado_em")
            .order("id", { ascending: true })
            .range(de, ate),
      ),
    ]);

  const erro =
    respostaDosLeads.error ??
    respostaDasFaltas.error ??
    respostaDosClientes.error;

  if (erro) {
    return { ...SEM_DADOS, falha: `Não deu para ler o funil: ${erro.message}` };
  }

  const linhas = (respostaDosLeads.data ?? []) as LinhaDeLead[];

  const faltas = contarRemarcacoesPorLead(
    (respostaDasFaltas.data ?? []) as {
      id: number;
      lead_id: number;
      status: string;
      criado_em: string;
    }[],
  );

  const clientes = new Map<number, string>();
  for (const cliente of (respostaDosClientes.data ?? []) as {
    id: number;
    nome: string | null;
  }[]) {
    clientes.set(cliente.id, (cliente.nome ?? "").trim() || "Sem nome");
  }

  // Falhar aqui não derruba o quadro: os cards abrem sem o valor vendido, e o
  // modal de vendas diz o motivo quando alguém abrir.
  const vendas = new Map<number, { total: number; quantidade: number }>();
  if (!respostaDasVendas.error) {
    for (const { lead_id, valor } of (respostaDasVendas.data ?? []) as {
      lead_id: number;
      valor: number | string;
    }[]) {
      const atual = vendas.get(lead_id) ?? { total: 0, quantidade: 0 };
      vendas.set(lead_id, {
        total: (Math.round(atual.total * 100) + Math.round(Number(valor) * 100)) / 100,
        quantidade: atual.quantidade + 1,
      });
    }
  }

  // Para cada lead, a data mais recente em que ele entrou na etapa que está
  // hoje (`linha.etapa`) — não a mais recente entre todas as etapas por que já
  // passou, senão um lead que voltou de Reagendamento para Comparecimento e
  // depois para Reagendamento de novo pegaria a data da passagem errada.
  const etapaAtualPorLead = new Map(linhas.map((l) => [l.id, l.etapa]));
  const entrouNaEtapaEm = new Map<number, string>();
  for (const evento of respostaDosEventosDeEtapa.data ?? []) {
    if (etapaAtualPorLead.get(evento.lead_id) !== evento.para_etapa) continue;
    const atual = entrouNaEtapaEm.get(evento.lead_id);
    if (!atual || evento.criado_em > atual) {
      entrouNaEtapaEm.set(evento.lead_id, evento.criado_em);
    }
  }

  const contexto = { hoje: new Date(), clientes, faltas, vendas, entrouNaEtapaEm };

  const leads: LeadDoFunil[] = [];
  const foraDoQuadro = new Set<string>();

  for (const linha of linhas) {
    const lead = montarLeadDoFunil(linha, contexto);

    // Etapa que o quadro não tem coluna para desenhar. O lead não é descartado
    // em silêncio: ele fica de fora do quadro e o aviso diz que ficou, porque
    // lead que desaparece da tela sem explicação é o pior dos dois casos.
    if (lead === null) {
      foraDoQuadro.add(linha.etapa);
      continue;
    }

    leads.push(lead);
  }

  return {
    leads,
    // Ordem de nome, e não de id: o filtro é uma lista para ler.
    clientes: [...clientes]
      .map(([id, nome]) => ({ id, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    falha: null,
    aviso: montarAviso(respostaDosLeads.cortado, foraDoQuadro),
  };
}

function montarAviso(cortado: boolean, foraDoQuadro: Set<string>) {
  const avisos: string[] = [];

  if (cortado) {
    avisos.push(
      "A leitura de leads atingiu o teto de segurança: o quadro mostra os mais recentes. Nada foi perdido no banco, mas esta lista não está completa.",
    );
  }

  if (foraDoQuadro.size > 0) {
    const nomes = [...foraDoQuadro].map((nome) => `"${nome}"`).join(", ");
    avisos.push(
      `Há lead em etapa que o funil não tem: ${nomes}. Esses leads não aparecem no quadro até a etapa deles ser corrigida.`,
    );
  }

  return avisos.length > 0 ? avisos.join(" ") : null;
}
