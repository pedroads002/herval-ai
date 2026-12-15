"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BotOff, ListFilter, MessageSquare, Search } from "lucide-react";
import {
  ehAtendimento,
  ehDoLead,
  ehRetornoDaClinica,
  indexarMensagens,
  textoVisivel,
  ultimaFala,
  ultimaMensagem,
} from "@/data/mensagens";
import { tempoRelativo } from "@/lib/tempo";
import {
  combinaComBusca,
  combinaComFiltro,
  filtrosDeSituacao,
  type FiltroDeSituacao,
} from "@/lib/filtros";
import {
  etapasVisuais,
  etapaVisualDe,
  rotuloDaEtapa,
  type EtapaVisual,
} from "@/data/etapasVisuais";
import type {
  ClinicaDoAtendimento,
  LeadEmAtendimento,
  MensagemEmAtendimento,
} from "@/lib/dados/atendimento";

/** De quem foi a última fala, dito em duas palavras na frente do trecho. */
function prefixoDoTrecho(mensagem: MensagemEmAtendimento) {
  if (ehDoLead(mensagem)) return "";
  return ehAtendimento(mensagem) ? "Você: " : "Automático: ";
}

/**
 * Venda Ganha e Venda Perdida não pedem atendimento, mesmo quando a última
 * fala foi do lead — "amei o resultado, obrigada" não é uma pergunta em
 * aberto. A regra sai de `situacaoDaEtapa`, a mesma que a Fila de Tarefas e o
 * Funil usam, para as três telas não discordarem sobre o mesmo lead.
 */
function encerrado(lead: LeadEmAtendimento) {
  // Etapas em que a Helô nunca envia mensagem (Trava 6 do n8n): ninguém da
  // clínica deve resposta ali, então o lead não entra em "Aguardando resposta".
  return ["Outros Contatos", "Comparecimento", "Venda Ganha", "Venda Perdida"].includes(
    lead.etapa,
  );
}

/**
 * Uma conversa da lista: o lead mais o resumo do último turno de fala.
 *
 * `aguardando` vale quando a bola está com a equipe: o lead falou e ninguém
 * respondeu, ou ninguém falou nada desde que ele chegou. A ordem da tela é
 * sempre a da mensagem mais recente (`quando`).
 */
type Conversa = {
  lead: LeadEmAtendimento;
  trecho: string;
  quando: number;
  aguardando: boolean;
  fechado: boolean;
};

export default function ListaAtendimentos({
  leads,
  mensagens,
  clinicas,
  falha,
}: {
  leads: LeadEmAtendimento[];
  mensagens: MensagemEmAtendimento[];
  clinicas: ClinicaDoAtendimento[];
  falha: string | null;
}) {
  const [busca, setBusca] = useState("");
  /**
   * "Todos" e não "Ativos" como padrão: aqui a lista já separa por si o que
   * pede resposta do que é só histórico, então esconder metade da base na
   * abertura tiraria conversa de vista sem a pessoa ter pedido.
   */
  const [filtro, setFiltro] = useState<FiltroDeSituacao>("Todos");
  /**
   * Fica fora do filtro de situação de propósito, e não como mais uma opção
   * daquela lista.
   *
   * Dois motivos. O primeiro é que aquela lista é compartilhada com a Fila de
   * Tarefas, que não tem dado de pausa nenhum — uma opção lá significaria uma
   * opção que não funciona na outra tela. O segundo é que escolher na lista é
   * trocar uma pergunta por outra, e aqui as duas se somam: "aguardando
   * resposta E com a Helô pausada" é o lead que ninguém vai atender se o CRC
   * não abrir, e é esse o cruzamento que faz este botão existir.
   */
  const [soPausadas, setSoPausadas] = useState(false);

  /**
   * O cliente escolhido, somado aos outros filtros em vez de substituir
   * nenhum: "Todas as clínicas" é o padrão porque a tela existe para olhar o
   * atendimento inteiro, e recortar por cliente é uma pergunta a mais.
   */
  const [clinicaId, setClinicaId] = useState<number | "todas">("todas");

  /** Etapa do Funil: soma-se aos outros filtros, como o cliente. */
  const [etapa, setEtapa] = useState<EtapaVisual | "todas">("todas");

  // A conversa inteira é varrida uma vez, e não uma vez por linha da lista.
  const porLead = useMemo(() => indexarMensagens(mensagens), [mensagens]);

  const conversas = useMemo<Conversa[]>(
    () =>
      leads.map((lead) => {
        const ultima = ultimaMensagem(porLead, lead.id);
        // A fila se decide pela última fala de verdade. Reação aparece na
        // conversa, mas não é turno: um ❤️ não devolve o lead para a espera,
        // nem reinicia a contagem de quanto tempo ele está sem resposta.
        const fala = ultimaFala(porLead, lead.id);
        const fechado = encerrado(lead);

        // Lead sem fala nenhuma: chegou e ninguém conversou com ele — ou só
        // reagiu a algo. É a fila mais antiga que existe, e por isso entra
        // pelo tempo de chegada.
        if (!fala) {
          return {
            lead,
            trecho: ultima ? textoVisivel(ultima) : "Nenhuma mensagem ainda.",
            quando: lead.minutosAtras,
            aguardando: !fechado,
            fechado,
          };
        }

        // Retorno da clínica = IA, humano ou follow-up/template da régua.
        // Aviso de protocolo ("ninguém atendeu") não conta.
        const atendida = ehRetornoDaClinica(fala);
        return {
          lead,
          // Mídia com legenda mostra a legenda; sem legenda, o rótulo do
          // formato. É a mesma função que a bolha da conversa usa, para a
          // lista e a tela do lead nunca discordarem sobre o que foi dito.
          //
          // O prefixo diz de quem foi a última fala. "Automático:" existe
          // separado de "Você:" porque ninguém da equipe escreveu aquilo — ler
          // "Você: recebi seu áudio" faria o CRC achar que já respondeu.
          // `ultima` existe sempre que `fala` existe, mas o compilador não
          // tem como saber: o `?? fala` é só para ele, e nunca é usado.
          trecho:
            prefixoDoTrecho(ultima ?? fala) + textoVisivel(ultima ?? fala),
          quando: (ultima ?? fala).minutosAtras,
          // Quem espera é quem ainda não foi atendido por gente ou pela IA.
          // Mensagem automática não tira o lead da fila: ela é o aviso de que
          // ele continua nela.
          aguardando: !atendida && !fechado,
          fechado,
        };
      }),
    [leads, porLead],
  );

  /**
   * Quantos leads estão com a Helô pausada, na base inteira e não no que a
   * tela mostra agora. É o número do botão, e ele precisa valer antes de
   * qualquer filtro: contar só o que está visível faria o botão mostrar zero
   * justamente quando a busca escondeu o lead que a pessoa procura.
   */
  const pausadas = useMemo(
    () => conversas.filter(({ lead }) => lead.iaPausada).length,
    [conversas],
  );

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return conversas.filter((conversa) => {
      const { lead } = conversa;
      if (soPausadas && !lead.iaPausada) return false;
      if (clinicaId !== "todas" && lead.clinicaId !== clinicaId) return false;
      if (etapa !== "todas" && etapaVisualDe(lead.etapa) !== etapa) return false;
      const filtravel = { ...lead, clinica: lead.nomeDaClinica };
      if (!combinaComBusca(filtravel, termo)) return false;
      // Nesta tela, "Em Atendimento" e "Aguardando Resposta" são sobre quem
      // falou por último (a mesma regra das seções abaixo), e não sobre a
      // etapa do Funil. Exigir os dois ao mesmo tempo (etapa E última fala)
      // se contradizia e esvaziava a lista. Para filtrar por etapa há o
      // seletor próprio.
      if (filtro === "Aguardando Resposta") return conversa.aguardando;
      if (filtro === "Em Atendimento")
        return !conversa.aguardando && !conversa.fechado;
      return combinaComFiltro(filtravel, filtro);
    });
  }, [conversas, busca, filtro, soPausadas, clinicaId, etapa]);

  /**
   * Em todas as seções, com ou sem filtro: a mensagem mais recente primeiro,
   * do mais novo para o mais antigo. Empate no minuto: o lead mais novo.
   */
  const maisRecentePrimeiro = (a: Conversa, b: Conversa) =>
    a.quando - b.quando || b.lead.id - a.lead.id;

  const aguardando = useMemo(
    () => visiveis.filter((c) => c.aguardando).sort(maisRecentePrimeiro),
    [visiveis],
  );

  /** Em andamento, bola com o lead. */
  const respondidos = useMemo(
    () =>
      visiveis
        .filter((c) => !c.aguardando && !c.fechado)
        .sort(maisRecentePrimeiro),
    [visiveis],
  );

  /** Ganhos e perdidos ficam por último: existem para consulta, não para agir. */
  const fechados = useMemo(
    () => visiveis.filter((c) => c.fechado).sort(maisRecentePrimeiro),
    [visiveis],
  );

  /**
   * Falha de leitura não é lista vazia. Sem esta distinção, banco fora do ar e
   * fila realmente vazia viram a mesma tela em branco — e a primeira é um
   * defeito que o CRC interpretaria como "não tem ninguém para atender".
   */
  if (falha) {
    return (
      <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
        <p className="text-sm font-bold text-herval-preto">
          Não deu para carregar as conversas.
        </p>
        <p className="mt-1 text-sm font-medium text-black/60">{falha}</p>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Busca e filtro, no mesmo formato da Fila de Tarefas. */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/35" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, telefone ou clínica"
            className="w-full rounded-full border border-black/15 bg-herval-branco py-3 pl-11 pr-4 text-sm text-herval-preto outline-none transition-colors placeholder:text-black/35 focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20"
          />
        </div>

        <div className="relative shrink-0">
          <ListFilter className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/35" />
          <select
            value={filtro}
            onChange={(e) => setFiltro(e.target.value as FiltroDeSituacao)}
            aria-label="Filtrar por situação do lead"
            className="w-full rounded-full border border-black/15 bg-herval-branco py-3 pl-11 pr-5 text-sm font-bold text-herval-preto outline-none transition-colors focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20 sm:w-auto"
          >
            {filtrosDeSituacao.map((opcao) => (
              <option key={opcao} value={opcao}>
                {opcao}
              </option>
            ))}
          </select>
        </div>

        <div className="relative shrink-0">
          <select
            value={clinicaId === "todas" ? "todas" : String(clinicaId)}
            onChange={(e) =>
              setClinicaId(
                e.target.value === "todas" ? "todas" : Number(e.target.value),
              )
            }
            aria-label="Filtrar por clínica"
            className="w-full rounded-full border border-black/15 bg-herval-branco py-3 pl-5 pr-5 text-sm font-bold text-herval-preto outline-none transition-colors focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20 sm:w-auto"
          >
            <option value="todas">Todas as clínicas</option>
            {clinicas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </div>

        <div className="relative shrink-0">
          <select
            value={etapa}
            onChange={(e) => setEtapa(e.target.value as EtapaVisual | "todas")}
            aria-label="Filtrar por etapa do funil"
            className="w-full rounded-full border border-black/15 bg-herval-branco py-3 pl-5 pr-5 text-sm font-bold text-herval-preto outline-none transition-colors focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20 sm:w-auto"
          >
            <option value="todas">Todas as etapas</option>
            {etapasVisuais.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </div>

        {/*
          Só fica apagado quando não há nenhum lead pausado E o filtro está
          desligado. A segunda metade da condição não é zelo à toa: sem ela,
          reativar a Helô do último lead pausado com o filtro ligado apagaria o
          botão com ele ainda ligado — a lista ficaria vazia e sem nada para
          clicar que a trouxesse de volta.
        */}
        <button
          type="button"
          onClick={() => setSoPausadas((antes) => !antes)}
          disabled={pausadas === 0 && !soPausadas}
          aria-pressed={soPausadas}
          title={
            pausadas === 0
              ? "Nenhum lead está com a Helô pausada agora."
              : "Mostrar só os leads que estão esperando um CRC responder."
          }
          className={[
            "inline-flex shrink-0 items-center gap-2 rounded-full border px-5 py-3 text-sm font-bold transition-colors",
            soPausadas
              ? "border-herval-preto bg-herval-preto text-herval-branco"
              : "border-black/15 bg-herval-branco text-black/60 hover:text-herval-preto enabled:hover:border-black/30 disabled:opacity-45",
          ].join(" ")}
        >
          <BotOff className="h-4 w-4" />
          Helô pausada
          <span
            className={[
              "rounded-full px-2 py-0.5 text-xs font-extrabold",
              soPausadas ? "bg-white/20" : "bg-black/[0.07] text-black/55",
            ].join(" ")}
          >
            {pausadas}
          </span>
        </button>
      </div>

      <p className="text-sm font-medium text-black/55">
        <span className="font-extrabold text-herval-preto">
          {visiveis.length}
        </span>{" "}
        {visiveis.length === 1 ? "conversa exibida" : "conversas exibidas"} de{" "}
        <span className="font-extrabold text-herval-preto">
          {conversas.length}
        </span>{" "}
        na fila.
      </p>

      <Secao
        titulo="Aguardando resposta"
        descricao="A última mensagem foi do lead, ou ninguém atendeu ainda. Aviso de protocolo não conta como resposta."
        conversas={aguardando}
        vazio="Nenhum lead esperando resposta agora."
        destacado
      />

      <Secao
        titulo="Já respondidos"
        descricao="A última mensagem foi da clínica."
        conversas={respondidos}
        vazio="Nenhuma conversa respondida ainda."
      />

      <Secao
        titulo="Encerrados"
        descricao="Venda ganha ou perdida. Ficam aqui só para consulta."
        conversas={fechados}
        vazio="Nenhuma conversa encerrada."
      />
    </div>
  );
}

function Secao({
  titulo,
  descricao,
  conversas,
  vazio,
  destacado = false,
}: {
  titulo: string;
  descricao: string;
  conversas: Conversa[];
  vazio: string;
  destacado?: boolean;
}) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-herval-preto">
          {titulo}
        </h2>
        <span
          className={[
            "rounded-full px-2.5 py-0.5 text-xs font-extrabold",
            destacado && conversas.length > 0
              ? "bg-herval-verde text-herval-preto"
              : "border border-black/15 text-black/55",
          ].join(" ")}
        >
          {conversas.length}
        </span>
        <p className="text-xs font-medium text-black/45">{descricao}</p>
      </div>

      {conversas.length === 0 ? (
        <p className="rounded-card border border-black/10 bg-herval-branco px-5 py-6 text-sm font-medium text-black/50 shadow-card">
          {vazio}
        </p>
      ) : (
        <ul className="space-y-2">
          {conversas.map((conversa) => (
            <LinhaDaConversa key={conversa.lead.id} conversa={conversa} />
          ))}
        </ul>
      )}
    </section>
  );
}

function LinhaDaConversa({ conversa }: { conversa: Conversa }) {
  const { lead, trecho, quando, aguardando } = conversa;

  return (
    <li>
      <Link
        href={`/atendimento/${lead.id}`}
        className="flex items-center gap-4 rounded-card border border-black/10 bg-herval-branco px-5 py-4 shadow-card transition-colors hover:border-herval-verde"
      >
        <span
          className={[
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
            aguardando
              ? "bg-herval-verde text-herval-preto"
              : "bg-black/[0.06] text-black/40",
          ].join(" ")}
        >
          <MessageSquare className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <p className="font-bold text-herval-preto">{lead.lead}</p>
            <p className="text-xs font-medium text-black/45">
              {lead.nomeDaClinica} · {lead.origem}
            </p>
          </div>
          <p className="mt-0.5 truncate text-sm font-medium text-black/60">
            {trecho}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="text-xs font-bold text-black/45">
            {tempoRelativo(quando)}
          </span>

          <div className="flex items-center gap-1.5">
            {/*
              A pausa da Helô, só quando há uma valendo.

              O cinza é o mesmo do botão na tela do lead, e não é falta de
              destaque: pausa é a Helô desligada, não defeito, e vermelho neste
              painel significa erro. Quem avisa é a etiqueta existir — num lead
              normal não existe nada aqui.

              Vale mais em "Aguardando resposta": lá o lead pausado é o único
              que ninguém vai atender se o CRC não abrir, e sem isto a linha
              dele é idêntica à de quem a Helô já está respondendo.
            */}
            {lead.iaPausada && (
              <span
                title={
                  lead.pausa
                    ? `Helô pausada por ${lead.pausa.por}${lead.pausa.horas ? ` às ${lead.pausa.horas}` : ""}`
                    : "Helô pausada neste lead"
                }
                className="inline-flex items-center gap-1 rounded-full bg-black/[0.06] px-2.5 py-1 text-[11px] font-bold text-black/55"
              >
                <BotOff className="h-3 w-3" />
                Helô pausada
              </span>
            )}

            <span className="rounded-full bg-herval-verde/15 px-2.5 py-1 text-[11px] font-bold text-herval-preto">
              {rotuloDaEtapa(lead.etapa)}
            </span>
          </div>
        </div>
      </Link>
    </li>
  );
}
