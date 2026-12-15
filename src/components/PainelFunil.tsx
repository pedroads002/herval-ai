"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Clock,
  ExternalLink,
  Move,
  RotateCcw,
  Search,
  Trophy,
  X,
} from "lucide-react";
import MenuDeEtapa, { type PassoDoMenu } from "@/components/MenuDeEtapa";
import VendasDoLead from "@/components/VendasDoLead";
import type { DadosDaMovimentacao } from "@/components/ProvedorLeads";
import { moverLeadDeEtapa } from "@/lib/acoes/funil";
import { ETAPA_GANHA, type EtapaFunil } from "@/data/leads";
import {
  etapasVisuais,
  etapaVisualDe,
  passoDoFollowUp,
} from "@/data/etapasVisuais";
import { formatarReais } from "@/lib/dados/linhaDeVenda";
// Do módulo puro, e não de `dados/funil.ts`: aquele importa o cliente de
// servidor do Supabase, e nada disso tem o que fazer no pacote do navegador.
import {
  diaDoMesEmBrasilia,
  type ClienteDoFunil,
  type LeadDoFunil,
} from "@/lib/dados/linhaDoFunil";

const periodos = ["Todos", "Este mês", "Chegaram hoje"] as const;
type Periodo = (typeof periodos)[number];

/**
 * O cliente escolhido no filtro: todos, um cliente pelo id, ou os leads que não
 * têm cliente nenhum.
 *
 * "sem" existe porque lead com `clinica_id` vazio não pertence a cliente algum,
 * e sem essa opção ele só apareceria em "Todos os clientes" — um lead que o
 * quadro mostra mas que nenhum funil de cliente explica. A opção só aparece
 * quando existe lead assim.
 */
type FiltroDeCliente = "todos" | "sem" | number;

function dentroDoPeriodo(dias: number, periodo: Periodo) {
  if (periodo === "Chegaram hoje") return dias === 0;
  // Mês calendário em Brasília: no dia 3, são os leads de 0 a 2 dias atrás.
  if (periodo === "Este mês") return dias < diaDoMesEmBrasilia();
  return true;
}

function doClienteEscolhido(lead: LeadDoFunil, escolhido: FiltroDeCliente) {
  if (escolhido === "todos") return true;
  if (escolhido === "sem") return lead.clinicaId === null;
  return lead.clinicaId === escolhido;
}

export default function PainelFunil({
  leads,
  clientes,
  falha,
  seletorDeCliente = true,
}: {
  leads: LeadDoFunil[];
  clientes: ClienteDoFunil[];
  falha: string | null;
  /**
   * Falso para quem é cliente: a lista de `clientes` já chega com um só nome
   * (o RLS não devolve outra clínica para essa sessão), então o seletor só
   * repetiria "Todos os clientes" — sem opção real de ver outra operação.
   */
  seletorDeCliente?: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [periodo, setPeriodo] = useState<Periodo>("Todos");
  /**
   * Começa em "todos" de propósito: é o que a tela sempre mostrou, e ninguém
   * perde de vista um lead só porque abriu o funil sem escolher cliente.
   */
  const [cliente, setCliente] = useState<FiltroDeCliente>("todos");
  // Card com o menu "Mover para" aberto.
  const [movendo, setMovendo] = useState<number | null>(null);
  /**
   * Mover é livre, mas Venda Perdida cobra o motivo antes de aceitar. Daí o
   * menu ter passos.
   */
  const [passo, setPasso] = useState<PassoDoMenu>("etapa");
  /** Lead cuja etapa está sendo gravada agora. */
  const [gravando, setGravando] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  /**
   * O lead com o modal de vendas aberto. `registrando` é quando o modal abriu
   * porque alguém escolheu "Venda Ganha" no menu: aí ele já começa no
   * formulário, e é a gravação da venda que move o card.
   */
  const [vendendo, setVendendo] = useState<{
    id: number;
    nome: string;
    registrando: boolean;
  } | null>(null);

  /**
   * Há lead sem cliente na base? Só então o filtro oferece "Sem cliente". Se a
   * opção estivesse sempre lá, ela levaria a um quadro vazio sem motivo.
   */
  const temLeadSemCliente = useMemo(
    () => leads.some((lead) => lead.clinicaId === null),
    [leads],
  );

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return leads.filter(
      (lead) =>
        doClienteEscolhido(lead, cliente) &&
        dentroDoPeriodo(lead.diasNaEtapaAtras, periodo) &&
        (termo === "" ||
          lead.nome.toLowerCase().includes(termo) ||
          lead.telefone.toLowerCase().includes(termo)),
    );
  }, [leads, busca, periodo, cliente]);

  const colunas = useMemo(
    () =>
      // As 10 colunas da tela: F1 a F7 aparecem juntas em "Follow-Up". O lead
      // continua com a etapa real (F1 a F7) e o card mostra o passo.
      etapasVisuais.map((etapa) => ({
        etapa,
        cards: visiveis.filter((lead) => etapaVisualDe(lead.etapa) === etapa),
      })),
    [visiveis],
  );

  function abrirMenu(id: number) {
    setMovendo((atual) => (atual === id ? null : id));
    setPasso("etapa");
  }

  async function mover(
    id: number,
    etapa: EtapaFunil,
    dados?: DadosDaMovimentacao,
  ) {
    setMovendo(null);
    setPasso("etapa");
    setErro(null);

    // Venda Ganha cobra a venda (valor e procedimento) antes de mover — o
    // mesmo raciocínio do motivo em Venda Perdida. Quem move é `salvarVenda`.
    if (etapa === ETAPA_GANHA) {
      const lead = leads.find((l) => l.id === id);
      setVendendo({ id, nome: lead?.nome ?? "Lead", registrando: true });
      return;
    }

    setGravando(id);

    try {
      const resultado = await moverLeadDeEtapa(
        id,
        etapa,
        dados?.motivoPerda ?? null,
      );
      // O card só muda de coluna quando a página recarrega com o que o banco
      // passou a dizer. Antecipar o movimento na tela é como a etapa mostrada
      // passaria a discordar da gravada quando a gravação falhasse.
      if (!resultado.ok) setErro(resultado.mensagem);
    } catch {
      setErro(
        "Não deu para falar com o servidor. Confira a conexão e tente de novo.",
      );
    } finally {
      setGravando(null);
    }
  }

  if (falha) {
    return (
      <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
        <p className="text-sm font-medium text-black/60">{falha}</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-7">
      {/* Cliente, busca e período */}
      <div className="flex shrink-0 flex-col gap-4 lg:flex-row lg:items-center">
        {seletorDeCliente && (
          <label className="inline-flex shrink-0 items-center gap-2">
            <span className="sr-only">Cliente</span>
            <select
              value={String(cliente)}
              onChange={(e) => setCliente(valorDoFiltro(e.target.value))}
              className="rounded-full border border-black/15 bg-herval-branco px-4 py-2.5 text-sm font-bold text-herval-preto outline-none transition-colors focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20"
            >
              <option value="todos">Todos os clientes</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
              {temLeadSemCliente && <option value="sem">Sem cliente</option>}
            </select>
          </label>
        )}

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/35" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou telefone"
            className="w-full rounded-full border border-black/15 bg-herval-branco py-3 pl-11 pr-4 text-sm text-herval-preto outline-none transition-colors placeholder:text-black/35 focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20"
          />
        </div>

        <div className="inline-flex shrink-0 rounded-full border border-black/15 bg-herval-branco p-1">
          {periodos.map((opcao) => {
            const ativo = opcao === periodo;
            return (
              <button
                key={opcao}
                type="button"
                onClick={() => setPeriodo(opcao)}
                aria-pressed={ativo}
                className={[
                  "rounded-full px-4 py-2 text-sm font-bold transition-colors",
                  ativo
                    ? "bg-herval-verde text-herval-preto"
                    : "text-black/60 hover:bg-black/5 hover:text-herval-preto",
                ].join(" ")}
              >
                {opcao}
              </button>
            );
          })}
        </div>
      </div>

      {erro && (
        <div
          role="status"
          className="shrink-0 rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-4"
        >
          <p className="text-sm font-medium text-black/70">{erro}</p>
        </div>
      )}

      <p className="shrink-0 text-sm font-medium text-black/55">
        <span className="font-extrabold text-herval-preto">
          {visiveis.length}
        </span>{" "}
        {visiveis.length === 1 ? "lead exibido" : "leads exibidos"} de{" "}
        <span className="font-extrabold text-herval-preto">{leads.length}</span>{" "}
        na base · {etapasVisuais.length} etapas. É normal etapa ficar vazia.
      </p>

      {/*
        Quadro.

        `items-start` é o que faz a coluna curta parar onde os leads dela
        acabam. Sem isso todas as colunas esticam até a altura da mais cheia,
        e uma etapa com seis leads vira uma caixa quase toda vazia.

        `max-h-full` dá o teto; quem passa dele rola dentro da própria coluna,
        sem arrastar as outras junto.

        As margens negativas anulam a folga da área de conteúdo para o quadro
        poder correr de ponta a ponta. Precisam bater com ela: enquanto a folga
        era `px-6`/`md:px-10`, eram `-mx-6`/`md:-mx-10`; agora que é `p-3`,
        passam a `-mx-3`. Fora de sincronia, o quadro sangra para debaixo do
        menu lateral.

        No celular o quadro ganha encaixe de rolagem (`snap`). A coluna tem
        85% da largura da tela, então a arrastada sempre para numa etapa
        inteira, com uma fatia da seguinte aparecendo de lado para avisar que
        há mais. Sem o encaixe, a rolagem parava onde a inércia do dedo
        quisesse — em geral no meio de duas etapas, mostrando metade de cada.

        `scroll-pl-3` existe para o encaixe respeitar a folga da esquerda: sem
        ele, a coluna encostaria na borda da tela e comeria os 12px de `px-3`.

        Nada disso vale de 768px para cima: lá a coluna volta aos 256px e a
        rolagem volta a ser livre, como sempre foi no computador.
      */}
      <div className="-mx-3 flex min-h-0 flex-1 snap-x snap-mandatory items-start gap-4 overflow-x-auto scroll-pl-3 px-3 pb-2 md:snap-none md:scroll-pl-0">
        {colunas.map(({ etapa, cards }) => (
          <section
            key={etapa}
            className="flex max-h-full w-[85vw] shrink-0 snap-start flex-col rounded-card border border-black/10 bg-black/[0.03] md:w-64"
          >
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-black/10 px-4 py-3.5">
              <h2 className="text-sm font-extrabold tracking-tight text-herval-preto">
                {etapa}
              </h2>
              <span
                className={[
                  "rounded-full px-2 py-0.5 text-xs font-extrabold tabular-nums",
                  cards.length > 0
                    ? "bg-herval-verde text-herval-preto"
                    : "border border-black/15 text-black/40",
                ].join(" ")}
              >
                {cards.length}
              </span>
            </header>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
              {cards.length === 0 && (
                <p className="px-1 py-6 text-center text-xs font-medium text-black/35">
                  Nenhum lead nesta etapa.
                </p>
              )}

              {cards.map((lead) => (
                <Cartao
                  key={lead.id}
                  lead={lead}
                  menuAberto={movendo === lead.id}
                  gravando={gravando === lead.id}
                  passo={passo}
                  aoAbrirMenu={() => abrirMenu(lead.id)}
                  aoPedirPasso={setPasso}
                  aoMover={(destino, dados) => mover(lead.id, destino, dados)}
                  aoAbrirVendas={() =>
                    setVendendo({
                      id: lead.id,
                      nome: lead.nome,
                      registrando: false,
                    })
                  }
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      {vendendo && (
        <VendasDoLead
          key={vendendo.id}
          leadId={vendendo.id}
          leadNome={vendendo.nome}
          comecarRegistrando={vendendo.registrando}
          aoFechar={() => setVendendo(null)}
        />
      )}
    </div>
  );
}

function Cartao({
  lead,
  menuAberto,
  gravando,
  passo,
  aoAbrirMenu,
  aoPedirPasso,
  aoMover,
  aoAbrirVendas,
}: {
  lead: LeadDoFunil;
  menuAberto: boolean;
  gravando: boolean;
  passo: PassoDoMenu;
  aoAbrirMenu: () => void;
  aoPedirPasso: (passo: PassoDoMenu) => void;
  aoMover: (etapa: EtapaFunil, dados?: DadosDaMovimentacao) => void;
  aoAbrirVendas: () => void;
}) {
  // Quem já comprou mostra o valor; quem está em Venda Ganha sem venda
  // registrada (movido antes de existir o campo) ganha o atalho para registrar.
  const mostrarVendas = lead.vendas > 0 || lead.etapa === ETAPA_GANHA;
  return (
    <article
      className={[
        "rounded-controle border border-black/10 bg-herval-branco p-3.5 shadow-card transition-opacity",
        gravando ? "opacity-50" : "",
      ].join(" ")}
    >
      <h3 className="text-sm font-bold text-herval-preto">{lead.nome}</h3>
      <p className="mt-0.5 text-xs font-medium text-black/45">
        {lead.telefone}
      </p>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {lead.cliente && (
          <span className="inline-flex items-center gap-1 rounded-full border border-black/15 px-2.5 py-1 text-[11px] font-bold text-black/65">
            <Building2 className="h-3 w-3" />
            {lead.cliente}
          </span>
        )}
        {passoDoFollowUp(lead.etapa) !== null && (
          <span
            title="Passo da régua de follow-up em que este lead está"
            className="rounded-full bg-herval-preto px-2.5 py-1 text-[11px] font-extrabold text-herval-branco"
          >
            {lead.etapa}
          </span>
        )}
        {lead.origem && (
          <span className="rounded-full bg-herval-verde/15 px-2.5 py-1 text-[11px] font-bold text-herval-preto">
            {lead.origem}
          </span>
        )}
        <span
          title="Quando o lead chegou"
          className="inline-flex items-center gap-1 rounded-full px-1 py-1 text-[11px] font-bold text-black/45"
        >
          <Clock className="h-3 w-3" />
          {textoDaChegada(lead.diasAtras)}
        </span>
        {lead.remarcacoes > 0 && (
          <span
            title="Consulta remarcada depois de uma falta"
            className="inline-flex items-center gap-1 rounded-full border border-black/20 px-2.5 py-1 text-[11px] font-bold text-black/70"
          >
            <RotateCcw className="h-3 w-3" />
            {lead.remarcacoes}
            {lead.remarcacoes === 1 ? " remarcação" : " remarcações"}
          </span>
        )}
      </div>

      {lead.motivoPerda && (
        <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-herval-preto px-2.5 py-1 text-[11px] font-bold text-herval-branco">
          <X className="h-3 w-3" />
          {lead.motivoPerda}
        </p>
      )}

      {mostrarVendas && (
        <button
          type="button"
          onClick={aoAbrirVendas}
          title={lead.vendas > 0 ? "Ver e corrigir as vendas" : "Registrar a venda"}
          className={[
            "mt-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition-colors",
            lead.vendas > 0
              ? "bg-herval-verde text-herval-preto hover:bg-herval-verdeEscuro"
              : "border border-dashed border-black/25 text-black/60 hover:border-herval-verde hover:text-herval-preto",
          ].join(" ")}
        >
          <Trophy className="h-3 w-3" />
          {lead.vendas > 0 ? (
            <span className="tabular-nums">
              {formatarReais(lead.vendido)}
              {lead.vendas > 1 && ` · ${lead.vendas} vendas`}
            </span>
          ) : (
            "Registrar venda"
          )}
        </button>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-black/10 pt-3">
        {/* Atalho para o atendimento sem sair do funil. */}
        <Link
          href={`/atendimento/${lead.id}`}
          className="inline-flex items-center gap-1 text-xs font-bold text-black/55 transition-colors hover:text-herval-preto"
        >
          Atender
          <ExternalLink className="h-3 w-3" />
        </Link>

        <button
          type="button"
          onClick={aoAbrirMenu}
          disabled={gravando}
          aria-expanded={menuAberto}
          className={[
            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition-colors disabled:cursor-not-allowed",
            menuAberto
              ? "bg-herval-preto text-herval-branco"
              : "border border-black/15 text-black/65 hover:border-herval-verde hover:bg-herval-verde/10 hover:text-herval-preto",
          ].join(" ")}
        >
          <Move className="h-3 w-3" />
          {gravando ? "Movendo..." : "Mover"}
        </button>
      </div>

      {menuAberto && (
        <div className="mt-3 rounded-controle bg-black/[0.04] p-2.5">
          <MenuDeEtapa
            etapaAtual={lead.etapa}
            passo={passo}
            aoPedirPasso={aoPedirPasso}
            aoMover={aoMover}
          />
        </div>
      )}
    </article>
  );
}

/** O `<select>` devolve texto; o id do cliente volta a ser número aqui. */
function valorDoFiltro(valor: string): FiltroDeCliente {
  if (valor === "todos" || valor === "sem") return valor;
  return Number(valor);
}

function textoDaChegada(dias: number) {
  if (dias === 0) return "hoje";
  if (dias === 1) return "ontem";
  return `${dias} dias`;
}
