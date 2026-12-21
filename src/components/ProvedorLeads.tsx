"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import {
  agendamentosIniciais,
  etapaPorStatus,
  type Agendamento,
  type StatusAgendamento,
} from "@/data/agendamentos";
import {
  ETAPA_AGENDADO,
  ETAPA_GANHA,
  ETAPA_PERDIDA,
  type EtapaFunil,
  type MotivoPerda,
} from "@/data/leads";
import {
  tarefasIniciais,
  type OpcaoDeLead,
  type StatusTarefa,
  type Tarefa,
} from "@/data/tarefas";
import { criarTarefa, decidirTarefa } from "@/lib/acoes/tarefas";
import type { NovaTarefa } from "@/lib/dados/linhaDeTarefa";
import {
  AGENTE_AUTOMATICO,
  historicoDeEtapasInicial,
  type Agente,
  type MudancaDeEtapa,
} from "@/data/historicoEtapas";
import {
  mensagensIniciais,
  type FormatoMensagem,
  type Mensagem,
} from "@/data/mensagens";
import {
  type CanalDeLigacao,
  type DesfechoDaLigacao,
  type Ligacao,
} from "@/data/ligacoes";
import { notasIniciais, type Nota } from "@/data/notas";
import { metasPadrao } from "@/data/metas";
import {
  consequenciaDaLigacao,
  TEXTO_DE_RETOMADA,
  type Consequencia,
  type ResultadoDaConversa,
} from "@/lib/regua";

/** O que o CRC precisa informar quando move o lead à mão. */
export type DadosDaMovimentacao = {
  motivoPerda?: MotivoPerda;
};

/** Horário e profissional definidos na Agenda. */
export type DadosDaConsulta = {
  profissionalId: number;
  especialidadeId: number;
  /** Dias até a consulta, no mesmo formato do agendamento. */
  consultaEmDias: number;
  hora: string;
  /** Recado livre de quem marcou. Opcional. */
  observacao?: string;
};

type ValorContexto = {
  tarefas: Tarefa[];
  /**
   * O que a leitura da fila não conseguiu entregar: banco fora do ar, teto de
   * linhas atingido, tarefa que não pôde ser desenhada. Nulo quando veio tudo.
   */
  avisoDaFila: string | null;
  agendamentos: Agendamento[];
  historicoDeEtapas: MudancaDeEtapa[];
  mensagens: Mensagem[];
  ligacoes: Ligacao[];
  notas: Nota[];
  /**
   * Grava a decisão da tarefa no banco e devolve um aviso em português quando
   * não deu — `null` quando gravou. A tela só muda depois que o banco
   * confirmou: marcar "avisado" na tela e falhar no banco faria o CRC acreditar
   * que registrou, e ninguém confere o banco para saber se a tela disse a
   * verdade. É o mesmo raciocínio de `enviarMensagem`.
   */
  definirStatus: (id: number, status: StatusTarefa) => Promise<string | null>;
  /** Os leads que o formulário de criar tarefa oferece, já em ordem de nome. */
  leadsParaTarefa: OpcaoDeLead[];
  /**
   * Cria uma tarefa à mão. Devolve um aviso em português quando não deu, e
   * `null` quando gravou — o mesmo contrato de `definirStatus`.
   *
   * A tarefa nova entra na fila na hora, com o que o servidor devolveu. Quando
   * a releitura no servidor não vem (lead apagado no meio do caminho), a tarefa
   * está criada e aparece no próximo carregamento: é por isso que o sucesso não
   * depende de ela voltar.
   */
  criarTarefaNaFila: (dados: NovaTarefa) => Promise<string | null>;
  moverEtapa: (
    id: number,
    etapa: EtapaFunil,
    dados?: DadosDaMovimentacao,
  ) => void;
  /** Marca o desfecho da consulta. O lead se move sozinho conforme a regra. */
  definirStatusDoAgendamento: (
    agendamentoId: number,
    status: StatusAgendamento,
  ) => void;
  /** Marca ou remarca a consulta de um lead. */
  definirConsulta: (leadId: number, dados: DadosDaConsulta) => void;
  /** O CRC assume a conversa e manda uma mensagem pelo painel. */
  enviarMensagem: (
    leadId: number,
    texto: string,
    formato?: FormatoMensagem,
  ) => Promise<ResultadoDoEnvio>;
  /**
   * Registra uma tentativa de ligação e aplica a régua: o número da tentativa
   * sai das anteriores, e a etapa se move sozinha conforme o desfecho.
   * Devolve o que a régua decidiu, para a tela poder mostrar.
   */
  registrarLigacao: (
    leadId: number,
    canal: CanalDeLigacao,
    desfecho: DesfechoDaLigacao,
    resultado?: ResultadoDaConversa,
    motivoPerda?: MotivoPerda,
  ) => Consequencia;
  adicionarNota: (leadId: number, texto: string) => void;
};

/** O que a rota de envio devolve, e que a tela mostra quando dá errado. */
export type ResultadoDoEnvio = { enviada: boolean; motivo?: string };

const ContextoLeads = createContext<ValorContexto | null>(null);

/**
 * Guarda a base compartilhada pelas telas de dentro do painel: os leads da fila
 * e os agendamentos. É assim que mover um card no Funil aparece na hora na Fila
 * de Tarefas, e que marcar uma falta na Agenda empurra o lead para
 * "Reagendamento" sem ninguém arrastar nada.
 *
 * As tarefas chegam prontas do servidor (`dados/tarefas.ts`), e a decisão de
 * cada uma é gravada no banco. O resto — agendamentos, mensagens, ligações,
 * notas — continua sendo só memória do navegador: nada é enviado nem salvo, e
 * ao recarregar a página volta ao estado inicial.
 */
export default function ProvedorLeads({
  usuario,
  tarefasDoBanco,
  leadsParaTarefa = [],
  avisoDaFila = null,
  children,
}: {
  /** Nome de quem está logado, vindo de `perfil.ts`. Assina as ações manuais. */
  usuario?: string;
  /**
   * A fila lida do banco. Ausente (o exemplo aberto, sem Supabase) cai no array
   * do código, que é vazio — a tela mostra fila zerada em vez de quebrar.
   *
   * É o valor inicial do estado: tarefa nova no banco (inserida à mão ou pelo
   * n8n) aparece quando a página é recarregada. O painel não fica escutando o
   * banco, e não ficar escutando é melhor que uma lista que se reescreve
   * sozinha por baixo de quem está decidindo.
   */
  tarefasDoBanco?: Tarefa[];
  /**
   * Os leads do banco, para o formulário de criar tarefa. Vazio no exemplo
   * aberto — e aí o formulário diz que não há lead para escolher, em vez de
   * oferecer uma lista vazia sem explicação.
   */
  leadsParaTarefa?: OpcaoDeLead[];
  /** O que a leitura da fila não conseguiu entregar. A Fila mostra na tela. */
  avisoDaFila?: string | null;
  children: React.ReactNode;
}) {
  const [tarefas, setTarefas] = useState<Tarefa[]>(
    tarefasDoBanco ?? tarefasIniciais,
  );
  const [agendamentos, setAgendamentos] =
    useState<Agendamento[]>(agendamentosIniciais);
  const [historicoDeEtapas, setHistoricoDeEtapas] = useState<MudancaDeEtapa[]>(
    historicoDeEtapasInicial,
  );
  const [mensagens, setMensagens] = useState<Mensagem[]>(mensagensIniciais);
  const [ligacoes, setLigacoes] = useState<Ligacao[]>([]);
  const [notas, setNotas] = useState<Nota[]>(notasIniciais);

  /**
   * Quem move o card na mão é o usuário autenticado. Não há cadastro de agente
   * à parte: o login já é a identidade, e duplicar isso criaria duas versões da
   * mesma pessoa. Sem sessão (o exemplo aberto), fica só "Humano".
   */
  const agenteHumano = useMemo<Agente>(
    () => ({ tipo: "Humano", ...(usuario ? { nome: usuario } : {}) }),
    [usuario],
  );

  const definirStatus = useCallback(
    async (id: number, status: StatusTarefa): Promise<string | null> => {
      const resultado = await decidirTarefa(id, status);
      if (!resultado.ok) return resultado.mensagem;

      setTarefas((atuais) =>
        atuais.map((tarefa) =>
          tarefa.id === id ? { ...tarefa, status } : tarefa,
        ),
      );

      return null;
    },
    [],
  );

  const criarTarefaNaFila = useCallback(
    async (dados: NovaTarefa): Promise<string | null> => {
      const resultado = await criarTarefa(dados);
      if (!resultado.ok) return resultado.mensagem;

      const nova = resultado.tarefa;
      // A mais nova primeiro, como a leitura do servidor devolve.
      if (nova) setTarefas((atuais) => [nova, ...atuais]);

      return null;
    },
    [],
  );

  /**
   * Grava a mudança de etapa. Sem isto a base só sabe onde o lead está agora,
   * e não quando ele chegou lá — que é a pergunta de qualquer medida de tempo
   * de resposta.
   */
  const registrar = useCallback(
    (
      leadId: number,
      etapaAnterior: EtapaFunil | null,
      etapaNova: EtapaFunil,
      agente: Agente,
    ) => {
      setHistoricoDeEtapas((atuais) => [
        ...atuais,
        {
          id: Math.max(0, ...atuais.map((m) => m.id)) + 1,
          leadId,
          etapaAnterior,
          etapaNova,
          minutosAtras: 0,
          agente,
        },
      ]);
    },
    [],
  );

  /**
   * Aplica a etapa no lead. `dados` só vem quando o CRC move à mão para uma
   * etapa que exige informação; o sistema, movendo sozinho, nunca precisa.
   */
  const aplicarEtapa = useCallback(
    (
      id: number,
      etapa: EtapaFunil,
      dados?: DadosDaMovimentacao,
      agente: Agente = AGENTE_AUTOMATICO,
    ) => {
      // A etapa de origem sai da lista atual, e não de dentro do setState: a
      // função de atualização não roda na hora.
      const anterior = tarefas.find((t) => t.id === id)?.etapa ?? null;
      if (anterior === etapa) return;

      setTarefas((atuais) =>
        atuais.map((tarefa) => {
          if (tarefa.id !== id) return tarefa;
          // O motivo só existe enquanto o lead está na etapa que o pede; sair
          // de lá limpa o campo para não sobrar dado sem sentido.
          const { motivoPerda: _m, ...resto } = tarefa;
          return {
            ...resto,
            etapa,
            ...(etapa === ETAPA_PERDIDA && dados?.motivoPerda
              ? { motivoPerda: dados.motivoPerda }
              : {}),
          };
        }),
      );

      registrar(id, anterior, etapa, agente);
    },
    [tarefas, registrar],
  );

  const moverEtapa = useCallback(
    (id: number, etapa: EtapaFunil, dados?: DadosDaMovimentacao) =>
      // Movimento manual: quem assina é o usuário logado.
      aplicarEtapa(id, etapa, dados, agenteHumano),
    [aplicarEtapa, agenteHumano],
  );

  const definirStatusDoAgendamento = useCallback(
    (agendamentoId: number, status: StatusAgendamento) => {
      // O lead sai da lista atual, e não de dentro do setState: a função de
      // atualização não roda na hora, então ler o valor de lá não é confiável.
      const alvo = agendamentos.find((a) => a.id === agendamentoId);
      if (!alvo) return;

      setAgendamentos((atuais) =>
        atuais.map((agendamento) =>
          agendamento.id === agendamentoId
            ? { ...agendamento, status }
            : agendamento,
        ),
      );

      // Regra automática: o desfecho da consulta manda o lead de etapa.
      const destino = etapaPorStatus(status);
      if (destino) aplicarEtapa(alvo.leadId, destino);
    },
    [agendamentos, aplicarEtapa],
  );

  const definirConsulta = useCallback(
    (leadId: number, dados: DadosDaConsulta) => {
      // Decidido sobre a lista atual, não dentro do setState, pelo mesmo motivo.
      const emAberto = agendamentos.find(
        (a) =>
          a.leadId === leadId &&
          (a.status === "Agendada" || a.status === "Faltou"),
      );
      // Remarcação é dar data nova a quem faltou; a primeira marcação não é.
      const remarcou = emAberto?.status === "Faltou";

      setAgendamentos((atuais) => {
        // Só corrigir o dia de uma consulta que continua de pé altera a linha
        // existente. Remarcar é outro ato: a falta continua registrada e nasce
        // um agendamento novo, senão o trabalho de remarcar sumiria da
        // produção, que conta pelo ato de agendar.
        if (emAberto && !remarcou) {
          return atuais.map((a) =>
            a.id === emAberto.id
              ? {
                  ...a,
                  ...dados,
                  status: "Agendada" as const,
                  criadoHaDias: 0,
                  confirmada: false,
                }
              : a,
          );
        }

        const lead = tarefas.find((t) => t.id === leadId);
        const proximoId = Math.max(0, ...atuais.map((a) => a.id)) + 1;
        return [
          ...atuais,
          {
            id: proximoId,
            leadId,
            clinicaId: emAberto?.clinicaId ?? lead?.clinicaId ?? 0,
            criadoHaDias: 0,
            status: "Agendada" as const,
            fechadoPor: "CRC" as const,
            // Este caminho é só o antigo mock em memória do navegador, que
            // nada mais escreve: quem agenda de verdade grava direto no
            // banco, via `marcarConsulta`.
            canalFechamento: null,
            modalidade: "Presencial" as const,
            confirmada: false,
            ...dados,
          },
        ];
      });

      // Remarcação efetivada: guarda a contagem e devolve o lead para agendado.
      const anterior = tarefas.find((t) => t.id === leadId)?.etapa ?? null;

      setTarefas((atuais) =>
        atuais.map((tarefa) =>
          tarefa.id === leadId
            ? {
                ...tarefa,
                etapa: ETAPA_AGENDADO,
                ...(remarcou
                  ? { remarcacoes: (tarefa.remarcacoes ?? 0) + 1 }
                  : {}),
              }
            : tarefa,
        ),
      );

      // Marcar a consulta é ato de quem está na Agenda; a etapa vem junto.
      if (anterior !== ETAPA_AGENDADO) {
        registrar(leadId, anterior, ETAPA_AGENDADO, agenteHumano);
      }
    },
    [agendamentos, tarefas, registrar, agenteHumano],
  );

  /**
   * Mensagem enviada pelo painel é do CRC, não da IA — por isso o remetente é
   * o usuário logado, e não há regra de automação por trás dela.
   */
  /**
   * Manda a resposta do CRC para o WhatsApp do lead, via /api/crc/enviar.
   *
   * A mensagem só entra na conversa depois de a rota confirmar que saiu. A
   * ordem importa: mostrar primeiro e desfazer depois faria o CRC acreditar
   * que respondeu quando não respondeu — e ninguém confere o WhatsApp para
   * saber se a tela disse a verdade.
   */
  const enviarMensagem = useCallback(
    async (
      leadId: number,
      texto: string,
      formato: FormatoMensagem = "texto",
    ): Promise<ResultadoDoEnvio> => {
      const conteudo = texto.trim();
      if (!conteudo)
        return { enviada: false, motivo: "A mensagem está vazia." };

      const lead = tarefas.find((t) => t.id === leadId);
      if (!lead) return { enviada: false, motivo: "Lead não encontrado." };

      let resultado: ResultadoDoEnvio;
      try {
        const resposta = await fetch("/api/crc/enviar", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            leadId,
            telefone: lead.telefone,
            texto: conteudo,
          }),
        });
        resultado = (await resposta.json()) as ResultadoDoEnvio;
      } catch {
        return {
          enviada: false,
          motivo: "Sem conexão com o painel. A mensagem não foi enviada.",
        };
      }

      if (!resultado.enviada) return resultado;

      setMensagens((atuais) => [
        ...atuais,
        {
          id: Math.max(0, ...atuais.map((m) => m.id)) + 1,
          leadId,
          remetente: agenteHumano,
          formato,
          minutosAtras: 0,
          texto: conteudo,
          status: "enviada",
        },
      ]);

      return resultado;
    },
    [agenteHumano, tarefas],
  );

  /**
   * O número da tentativa não é digitado nem guardado à parte: ele é quantas
   * ligações este lead já tem, mais uma. Contador solto é o que começa a
   * discordar do que de fato aconteceu.
   */
  const registrarLigacao = useCallback(
    (
      leadId: number,
      canal: CanalDeLigacao,
      desfecho: DesfechoDaLigacao,
      resultado?: ResultadoDaConversa,
      motivoPerda?: MotivoPerda,
    ): Consequencia => {
      // Tudo o que a régua precisa sai da lista atual, e não de dentro do
      // setState: a função de atualização não roda na hora.
      const tentativa = ligacoes.filter((l) => l.leadId === leadId).length + 1;
      const etapa = tarefas.find((t) => t.id === leadId)?.etapa ?? null;

      setLigacoes((atuais) => [
        ...atuais,
        {
          id: Math.max(0, ...atuais.map((l) => l.id)) + 1,
          leadId,
          canal,
          tentativa,
          minutosAtras: 0,
          desfecho,
        },
      ]);

      if (!etapa)
        return { etapa: null, retomada: false, abrirAgendamento: false };

      const consequencia = consequenciaDaLigacao(
        {
          etapa,
          tentativa,
          atendida: desfecho === "atendida",
          ...(resultado ? { resultado } : {}),
          ...(motivoPerda ? { motivoPerda } : {}),
        },
        metasPadrao,
      );

      // A mensagem de fechamento é do sistema, e vai antes da mudança de etapa
      // para a conversa contar a história na ordem em que aconteceu.
      if (consequencia.retomada) {
        setMensagens((atuais) => [
          ...atuais,
          {
            id: Math.max(0, ...atuais.map((m) => m.id)) + 1,
            leadId,
            remetente: AGENTE_AUTOMATICO,
            formato: "texto",
            minutosAtras: 0,
            texto: TEXTO_DE_RETOMADA,
            regra: "Tentativas de ligação esgotadas",
          },
        ]);
      }

      // Quem assina é o CRC: a etapa mudou porque uma pessoa ligou. O sistema
      // só escreveu o que a régua manda escrever.
      if (consequencia.etapa) {
        aplicarEtapa(
          leadId,
          consequencia.etapa,
          consequencia.motivoPerda
            ? { motivoPerda: consequencia.motivoPerda }
            : undefined,
          agenteHumano,
        );
      }

      return consequencia;
    },
    [ligacoes, tarefas, aplicarEtapa, agenteHumano],
  );

  const adicionarNota = useCallback(
    (leadId: number, texto: string) => {
      const conteudo = texto.trim();
      if (!conteudo) return;

      setNotas((atuais) => [
        ...atuais,
        {
          id: Math.max(0, ...atuais.map((n) => n.id)) + 1,
          leadId,
          autor: agenteHumano,
          minutosAtras: 0,
          texto: conteudo,
        },
      ]);
    },
    [agenteHumano],
  );

  const valor = useMemo(
    () => ({
      tarefas,
      avisoDaFila,
      agendamentos,
      historicoDeEtapas,
      mensagens,
      ligacoes,
      notas,
      definirStatus,
      leadsParaTarefa,
      criarTarefaNaFila,
      moverEtapa,
      definirStatusDoAgendamento,
      definirConsulta,
      enviarMensagem,
      registrarLigacao,
      adicionarNota,
    }),
    [
      tarefas,
      avisoDaFila,
      leadsParaTarefa,
      criarTarefaNaFila,
      agendamentos,
      historicoDeEtapas,
      mensagens,
      ligacoes,
      notas,
      definirStatus,
      moverEtapa,
      definirStatusDoAgendamento,
      definirConsulta,
      enviarMensagem,
      registrarLigacao,
      adicionarNota,
    ],
  );

  return (
    <ContextoLeads.Provider value={valor}>{children}</ContextoLeads.Provider>
  );
}

export function useLeads() {
  const valor = useContext(ContextoLeads);
  if (!valor) {
    throw new Error("useLeads precisa estar dentro de ProvedorLeads.");
  }
  return valor;
}
