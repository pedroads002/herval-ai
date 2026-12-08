/**
 * A conversão de uma linha de `leads` no card que o Funil desenha, e a
 * conferência do que a tela pede para gravar.
 *
 * Mora fora de `dados/funil.ts` e de `acoes/funil.ts` pelo mesmo motivo de
 * `consultaDoFormulario.ts` e `expedienteDaConsulta.ts`: aqui não há sessão nem
 * banco no caminho, então cada regra pode ser conferida uma por uma, sem precisar
 * estar logado. Um arquivo `"use server"` também não poderia exportar o tipo nem a
 * função síncrona que estão aqui.
 */

import {
  ETAPA_PERDIDA,
  etapasFunil,
  motivosDePerda,
  type EtapaFunil,
  type MotivoPerda,
} from "@/data/leads";

/** O lead como o quadro do Funil precisa dele. */
export type LeadDoFunil = {
  id: number;
  nome: string;
  /** Já pronto para leitura. Vazio virou "Sem telefone". */
  telefone: string;
  etapa: EtapaFunil;
  /** Nulo quando ninguém registrou por onde o lead chegou. */
  origem: string | null;
  /** Nome do cliente da agência a que o lead pertence. */
  cliente: string | null;
  /**
   * Id do cliente, do jeito que está em `leads.clinica_id`. É por ele que o
   * filtro de cliente do quadro escolhe, e não pelo nome: dois clientes podem
   * ter o mesmo nome, e nome é campo que muda.
   */
  clinicaId: number | null;
  /** Dias inteiros de calendário desde que o lead chegou. Hoje é 0. */
  diasAtras: number;
  /**
   * Dias inteiros de calendário desde que o lead entrou na etapa ATUAL. É o que
   * o filtro "Este mês"/"Chegaram hoje" usa — filtrar pela chegada do lead
   * (`diasAtras`) zerava colunas como Comparecimento ou Venda Ganha sempre que o
   * lead tinha chegado num mês e só avançado até ali no mês seguinte.
   *
   * Sem evento de etapa registrado (`lead_etapa_eventos` só grava mudança feita
   * pelo painel), cai em `diasAtras`: é a melhor informação que existe para esse
   * lead, e continua sendo o comportamento de antes desta mudança.
   */
  diasNaEtapaAtras: number;
  motivoPerda: MotivoPerda | null;
  /** Quantas vezes a consulta deste lead foi remarcada depois de uma falta. */
  remarcacoes: number;
  /** Soma do que o lead já pagou, em reais. Zero quando não há venda. */
  vendido: number;
  /** Quantas vendas o lead tem registradas. */
  vendas: number;
};

/**
 * Um cliente da agência, como o filtro do quadro precisa dele.
 *
 * A lista vem do cadastro inteiro, não dos leads lidos: cliente sem lead nenhum
 * também aparece no filtro, e escolher ele mostra um quadro vazio — que é a
 * resposta certa, e bem diferente de o cliente não estar lá.
 */
export type ClienteDoFunil = { id: number; nome: string };

/** A linha de `leads` como o PostgREST devolve: tudo texto, tudo anulável. */
export type LinhaDeLead = {
  id: number;
  nome: string | null;
  telefone: string | null;
  etapa: string;
  origem: string | null;
  criado_em: string;
  motivo_perda: string | null;
  clinica_id: number | null;
};

export type ContextoDoFunil = {
  /** Contra o que os dias de chegada são contados. */
  hoje: Date;
  /** Nome do cliente por id, já lido de `clinicas`. */
  clientes: Map<number, string>;
  /** Quantas faltas cada lead tem em `agendamentos`. */
  faltas: Map<number, number>;
  /** Total pago e quantidade de vendas por lead, lidos de `vendas`. */
  vendas?: Map<number, { total: number; quantidade: number }>;
  /**
   * Quando cada lead entrou na etapa em que está hoje, lido de
   * `lead_etapa_eventos` (a mudança mais recente para a etapa atual do lead).
   * Ausente para quem nunca passou por uma mudança de etapa pelo painel.
   */
  entrouNaEtapaEm?: Map<number, string>;
};

/**
 * Devolve o card, ou `null` quando a etapa do lead não tem coluna no quadro.
 *
 * Nulo não é erro: é o lead que o quadro não sabe onde desenhar. Quem chama
 * transforma isso em aviso na tela, porque lead que desaparece sem explicação é
 * pior que lead de fora do quadro declarado.
 */
export function montarLeadDoFunil(
  linha: LinhaDeLead,
  contexto: ContextoDoFunil,
): LeadDoFunil | null {
  const etapa = etapaValida(linha.etapa);
  if (etapa === null) return null;

  return {
    id: linha.id,
    nome: (linha.nome ?? "").trim() || "Lead sem nome",
    telefone: (linha.telefone ?? "").trim() || "Sem telefone",
    etapa,
    origem: (linha.origem ?? "").trim() || null,
    cliente:
      linha.clinica_id === null
        ? null
        : (contexto.clientes.get(linha.clinica_id) ?? null),
    clinicaId: linha.clinica_id,
    diasAtras: diasDesde(linha.criado_em, contexto.hoje),
    diasNaEtapaAtras: diasDesde(
      contexto.entrouNaEtapaEm?.get(linha.id) ?? linha.criado_em,
      contexto.hoje,
    ),
    motivoPerda: motivoValido(linha.motivo_perda),
    remarcacoes: contexto.faltas.get(linha.id) ?? 0,
    vendido: contexto.vendas?.get(linha.id)?.total ?? 0,
    vendas: contexto.vendas?.get(linha.id)?.quantidade ?? 0,
  };
}

/**
 * A etapa vem do banco como texto, e o cérebro no n8n também escreve nela.
 * Confiar sem conferir deixaria uma etapa desconhecida ser comparada com as
 * colunas do quadro e o lead sumir sem ninguém saber por quê.
 */
export function etapaValida(valor: string): EtapaFunil | null {
  return (etapasFunil as string[]).includes(valor)
    ? (valor as EtapaFunil)
    : null;
}

/** O CHECK da coluna já fecha a lista, mas o tipo que volta do PostgREST é texto. */
export function motivoValido(valor: string | null): MotivoPerda | null {
  if (valor === null) return null;
  return (motivosDePerda as string[]).includes(valor)
    ? (valor as MotivoPerda)
    : null;
}

/**
 * O dia de calendário de um instante, em Brasília, como número comparável.
 *
 * Tem de ser Brasília e não o fuso de quem roda: o servidor roda em UTC, e a
 * partir das 21h de Brasília o "hoje" dele já é amanhã. Foi isso que fez o
 * Funil mostrar 6 em "Chegaram hoje" enquanto o banco e os Relatórios tinham 29.
 */
function diaEmBrasilia(instante: Date): number {
  const [ano, mes, dia] = instante
    .toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })
    .split("-")
    .map(Number);
  return Date.UTC(ano, mes - 1, dia);
}

/** O dia do mês em Brasília (1 a 31) de hoje. Serve ao filtro "Este mês". */
export function diaDoMesEmBrasilia(agora: Date = new Date()): number {
  return Number(
    agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(8, 10),
  );
}

/**
 * Dias inteiros de calendário, não de vinte e quatro horas: quem chegou ontem às
 * 23h chegou "1 dia atrás" para quem olha a tela, mesmo que tenham passado duas
 * horas. É a mesma conta que o filtro "Chegaram hoje" espera, e no dia de
 * Brasília, igual à Visão Geral e aos Relatórios.
 */
export function diasDesde(criadoEm: string, hoje: Date): number {
  const chegada = new Date(criadoEm);
  if (Number.isNaN(chegada.getTime())) return 0;

  const dias = Math.round(
    (diaEmBrasilia(hoje) - diaEmBrasilia(chegada)) / 86_400_000,
  );

  // Lead com data no futuro (relógio adiantado) conta como hoje.
  return dias < 0 ? 0 : dias;
}

/**
 * Quantas consultas de cada lead são remarcação: a consulta marcada depois de
 * uma falta ou cancelamento da anterior. É a mesma regra de `idsDeRemarcacao`
 * (Relatórios e Visão Geral); contar faltas, como o selo fazia, mostrava
 * "1 remarcação" para quem faltou e nunca foi remarcado.
 */
export function contarRemarcacoesPorLead(
  consultas: { id: number; lead_id: number; status: string; criado_em: string }[],
): Map<number, number> {
  const porLead = new Map<number, typeof consultas>();
  for (const c of consultas) {
    const fila = porLead.get(c.lead_id);
    if (fila) fila.push(c);
    else porLead.set(c.lead_id, [c]);
  }

  const contagem = new Map<number, number>();
  for (const [leadId, fila] of porLead) {
    const emOrdem = [...fila].sort(
      (a, b) => a.criado_em.localeCompare(b.criado_em) || a.id - b.id,
    );
    let n = 0;
    for (let i = 1; i < emOrdem.length; i += 1) {
      const anterior = emOrdem[i - 1].status;
      if (anterior === "Faltou" || anterior === "Cancelada") n += 1;
    }
    if (n > 0) contagem.set(leadId, n);
  }
  return contagem;
}

/** O movimento que a tela pediu, já conferido contra as listas fechadas. */
export type MovimentoConferido = {
  etapa: EtapaFunil;
  motivo: MotivoPerda | null;
};

/**
 * Confere o que a tela mandou mover, antes de qualquer gravação.
 *
 * Uma ação de servidor é um endereço POST como outro qualquer: a tela já cobra o
 * motivo antes de aceitar Venda Perdida, e a recusa aqui é o que garante que a
 * regra vale mesmo quando o pedido não vem da tela.
 */
export function conferirMovimento(
  leadId: number,
  destino: string,
  motivoPerda: string | null,
): { erro: string } | MovimentoConferido {
  if (!Number.isInteger(leadId) || leadId <= 0) {
    return { erro: "Não deu para saber qual lead mover." };
  }

  const etapa = etapaValida(destino);
  if (etapa === null) return { erro: "Essa etapa não existe no funil." };

  if (etapa !== ETAPA_PERDIDA) return { etapa, motivo: null };

  // Venda Perdida sem motivo é o lead que ninguém consegue explicar depois — e o
  // motivo é o que alimenta o card "Motivos de perda" da Visão Geral.
  if (motivoPerda === null || motivoPerda === "") {
    return { erro: "Escolha o motivo da perda antes de mover o lead." };
  }

  const motivo = motivoValido(motivoPerda);
  if (motivo === null) {
    return { erro: "Esse motivo de perda não existe na lista." };
  }

  return { etapa, motivo };
}
