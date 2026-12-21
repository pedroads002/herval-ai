"use client";

import { useEffect, useMemo, useState } from "react";
import { Info, RefreshCw } from "lucide-react";
import { metasPadrao } from "@/data/metas";
import type { DadosDosRelatorios } from "@/lib/dados/relatorios";
import {
  avisoDosDesconhecidos,
  montarAgendamentosDoBanco,
  montarLeadsDoBanco,
} from "@/lib/relatorios/doBanco";
import AvisoDeCorte from "@/components/AvisoDeCorte";
import {
  baseDeLeads,
  dentroDaFaixa,
  montarAlertas,
  montarFollow,
  montarFunil,
  montarProducao,
  montarResumo,
  temAtividade,
  type Faixa,
  type LinhaFollow,
  type LinhaFunil,
  type LinhaProducao,
} from "@/lib/relatorios";
import { formatarNumero } from "@/lib/formato";
import PainelFilaAtendimento from "@/components/PainelFilaAtendimento";
import {
  comPercentual,
  estiloCampo,
  Kpi,
  Nome,
  Num,
  PontosDeAtencao,
  Tabela,
  Total,
  type Coluna,
} from "@/components/PecasDeRelatorio";

const abas = [
  { id: "funil", rotulo: "Funil Geral" },
  { id: "fila", rotulo: "Fila de Atendimento" },
] as const;

// A mesma lista, na mesma ordem, dos períodos da Visão Geral
// (`periodosDaVisao`): o "Personalizado" de lá é, aqui, o par de campos de data
// que fica sempre visível ao lado. Ver o porquê em `lib/visaoGeral/periodo.ts`.
const presets = [
  "Hoje",
  "Últimos 7 dias",
  "Últimos 30 dias",
  "Este mês",
  "Mês passado",
] as const;
type Preset = (typeof presets)[number];

/** Meia-noite de hoje, para as contas de dia não escorregarem por hora. */
function inicioDoDia(data: Date) {
  const copia = new Date(data);
  copia.setHours(0, 0, 0, 0);
  return copia;
}

const UM_DIA = 24 * 60 * 60 * 1000;

function diasAtrasDe(data: Date, hoje: Date) {
  return Math.round((hoje.getTime() - inicioDoDia(data).getTime()) / UM_DIA);
}

/**
 * Converte o preset numa faixa de dias. `ate` negativo é dia no futuro: "Este
 * mês" vai até o último dia do mês, e não até hoje, senão as consultas já
 * marcadas para os próximos dias ficariam de fora do mês que elas ocupam.
 */
function faixaDoPreset(preset: Preset, hoje: Date): Faixa {
  if (preset === "Hoje") return { de: 0, ate: 0 };
  if (preset === "Últimos 7 dias") return { de: 6, ate: 0 };
  if (preset === "Últimos 30 dias") return { de: 29, ate: 0 };

  if (preset === "Este mês") {
    const primeiro = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const ultimo = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
    return { de: diasAtrasDe(primeiro, hoje), ate: diasAtrasDe(ultimo, hoje) };
  }

  const primeiroDoPassado = new Date(
    hoje.getFullYear(),
    hoje.getMonth() - 1,
    1,
  );
  const ultimoDoPassado = new Date(hoje.getFullYear(), hoje.getMonth(), 0);
  return {
    de: diasAtrasDe(primeiroDoPassado, hoje),
    ate: diasAtrasDe(ultimoDoPassado, hoje),
  };
}

/** "2026-08-13" a partir de um Date, sem passar por fuso. */
function paraCampo(data: Date) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(
    data.getDate(),
  ).padStart(2, "0")}`;
}

function deCampo(valor: string) {
  const [ano, mes, dia] = valor.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
}

const relogio = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Os números vêm do banco, lidos pela página em `dados/relatorios.ts`. A
 * conversão para dias atrás acontece aqui, e não no servidor, pelo motivo
 * explicado em `lib/relatorios/doBanco.ts`: é o mesmo `hoje` que monta a faixa
 * do período.
 *
 * A aba "Fila de Atendimento" lê o mesmo pacote, mais as mudanças de etapa. O
 * que ela não consegue medir — tempo de resposta e cauda, que dependem de
 * registro de ligação — aparece lá como não medido. Ver `dados/relatorios.ts`.
 */
export default function PainelRelatorios({
  dados,
  seletorDeClinica = true,
}: {
  dados: DadosDosRelatorios;
  /**
   * Falso para quem é cliente: `dados.clinicas` já chega com uma só linha (a
   * própria), porque o RLS não devolve outra clínica para essa sessão — o
   * seletor só repetiria "Todas as clínicas" sem opção real de trocar.
   */
  seletorDeClinica?: boolean;
}) {
  const [hoje, setHoje] = useState<Date | null>(null);
  const [atualizadoEm, setAtualizadoEm] = useState<Date | null>(null);
  const [preset, setPreset] = useState<Preset>("Este mês");
  const [campoDe, setCampoDe] = useState("");
  const [campoAte, setCampoAte] = useState("");
  const [manual, setManual] = useState<Faixa | null>(null);
  const [clinicaId, setClinicaId] = useState<"todas" | number>("todas");
  const [mostrarSemAtividade, setMostrarSemAtividade] = useState(false);
  const [aba, setAba] = useState<(typeof abas)[number]["id"]>("funil");

  useEffect(() => {
    const agora = new Date();
    const dia = inicioDoDia(agora);
    setHoje(dia);
    setAtualizadoEm(agora);
    // Os campos começam refletindo o preset inicial ("Este mês"), que vai até
    // o último dia do mês para incluir as consultas já marcadas.
    const inicial = faixaDoPreset("Este mês", dia);
    setCampoDe(paraCampo(new Date(dia.getTime() - inicial.de * UM_DIA)));
    setCampoAte(paraCampo(new Date(dia.getTime() - inicial.ate * UM_DIA)));
  }, []);

  const faixa = useMemo<Faixa | null>(() => {
    if (!hoje) return null;
    return manual ?? faixaDoPreset(preset, hoje);
  }, [manual, preset, hoje]);

  const clinicasFiltradas = useMemo(
    () =>
      clinicaId === "todas"
        ? dados.clinicas
        : dados.clinicas.filter((c) => c.id === clinicaId),
    [clinicaId, dados.clinicas],
  );

  // A conversão das linhas do banco depende de que dia é hoje, e refaz junto
  // com ele — não com a faixa, que só recorta o que já foi convertido.
  const doBanco = useMemo(() => {
    if (!hoje) return null;

    const clinicaPorUnidade = new Map(dados.clinicaPorUnidade);
    const leads = montarLeadsDoBanco(dados.leads, hoje, new Set(dados.responderam));
    const agendamentos = montarAgendamentosDoBanco(
      dados.agendamentos,
      clinicaPorUnidade,
      hoje,
    );

    return {
      leads: leads.leads,
      agendamentos: agendamentos.agendamentos,
      aviso: avisoDosDesconhecidos({
        ...leads.desconhecidos,
        ...agendamentos.desconhecidos,
      }),
    };
  }, [dados, hoje]);

  const calculado = useMemo(() => {
    if (!faixa || !doBanco || !hoje) return null;

    const agendamentos = doBanco.agendamentos;
    const leads = baseDeLeads(doBanco.leads);
    // O mesmo relógio que a Fila usa: é ele que decide se a consulta de hoje já
    // passou do horário dela. Meia-noite de hoje é o piso seguro — por ela,
    // nenhuma consulta de hoje conta como passada.
    const agora = atualizadoEm ?? hoje;
    const funil = montarFunil({
      leads,
      agendamentos,
      faixa,
      clinicas: clinicasFiltradas,
      agora,
    });
    const producao = montarProducao({
      agendamentos,
      faixa,
      clinicas: clinicasFiltradas,
      agora,
    });
    const follow = montarFollow({
      leads,
      agendamentos,
      faixa,
      clinicas: clinicasFiltradas,
      agora,
    });

    const doPeriodo = agendamentos.filter(
      (a) =>
        clinicasFiltradas.some((c) => c.id === a.clinicaId) &&
        dentroDaFaixa(a.criadoHaDias, faixa),
    );

    return {
      funil,
      producao,
      follow,
      resumo: montarResumo(funil, producao, doPeriodo, faixa),
      alertas: montarAlertas(funil, producao, metasPadrao, {
        leads,
        agendamentos,
      }),
    };
  }, [faixa, doBanco, clinicasFiltradas, atualizadoEm, hoje]);

  if (dados.falha) {
    return (
      <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
        <p className="text-sm font-medium text-black/60">{dados.falha}</p>
      </div>
    );
  }

  if (!hoje || !faixa || !calculado || !doBanco) {
    return (
      <p className="text-sm font-medium text-black/45">
        Carregando os relatórios...
      </p>
    );
  }

  const { funil, producao, follow, resumo, alertas } = calculado;
  const producaoPorId = new Map(producao.map((l) => [l.clinica.id, l]));

  const visiveis = (linha: LinhaFunil) =>
    mostrarSemAtividade ||
    temAtividade(linha, producaoPorId.get(linha.clinica.id));

  const idsVisiveis = new Set(
    funil.filter(visiveis).map((linha) => linha.clinica.id),
  );

  const funilVisivel = funil.filter(visiveis);
  const producaoVisivel = producao.filter((l) => idsVisiveis.has(l.clinica.id));
  const followVisivel = follow.filter((l) => idsVisiveis.has(l.clinica.id));
  const escondidas = funil.length - funilVisivel.length;

  function aplicarPreset(opcao: Preset) {
    if (!hoje) return;
    setPreset(opcao);
    setManual(null);
    const nova = faixaDoPreset(opcao, hoje);
    const inicio = new Date(hoje.getTime() - nova.de * UM_DIA);
    const fim = new Date(hoje.getTime() - nova.ate * UM_DIA);
    setCampoDe(paraCampo(inicio));
    setCampoAte(paraCampo(fim));
    setAtualizadoEm(new Date());
  }

  function atualizar() {
    if (!hoje || !campoDe || !campoAte) return;
    const de = diasAtrasDe(deCampo(campoDe), hoje);
    const ate = diasAtrasDe(deCampo(campoAte), hoje);
    setManual({ de: Math.max(de, ate), ate: Math.min(de, ate) });
    setAtualizadoEm(new Date());
  }

  return (
    <div className="space-y-8">
      <AvisoDeCorte aviso={doBanco.aviso} />

      {/* Abas */}
      <div className="inline-flex rounded-full border border-black/15 bg-herval-branco p-1">
        {abas.map((opcao) => {
          const ativa = opcao.id === aba;
          return (
            <button
              key={opcao.id}
              type="button"
              onClick={() => setAba(opcao.id)}
              aria-pressed={ativa}
              className={[
                "rounded-full px-5 py-2 text-sm font-bold transition-colors",
                ativa
                  ? "bg-herval-verde text-herval-preto"
                  : "text-black/60 hover:bg-black/5 hover:text-herval-preto",
              ].join(" ")}
            >
              {opcao.rotulo}
            </button>
          );
        })}
      </div>

      {/* Filtros */}
      <section className="rounded-card border border-black/10 bg-herval-branco p-5 shadow-card">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex flex-wrap items-end gap-4">
            <div className="inline-flex rounded-full border border-black/15 p-1">
              {presets.map((opcao) => {
                const ativo = !manual && opcao === preset;
                return (
                  <button
                    key={opcao}
                    type="button"
                    onClick={() => aplicarPreset(opcao)}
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

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-black/45">
                De
              </span>
              <input
                type="date"
                value={campoDe}
                onChange={(e) => setCampoDe(e.target.value)}
                className={estiloCampo}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-black/45">
                Até
              </span>
              <input
                type="date"
                value={campoAte}
                onChange={(e) => setCampoAte(e.target.value)}
                className={estiloCampo}
              />
            </label>

            {seletorDeClinica && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-black/45">
                  Clínica
                </span>
                <select
                  value={clinicaId}
                  onChange={(e) =>
                    setClinicaId(
                      e.target.value === "todas"
                        ? "todas"
                        : Number(e.target.value),
                    )
                  }
                  className={estiloCampo}
                >
                  <option value="todas">Todas as clínicas</option>
                  {dados.clinicas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                      {c.ativa ? "" : " (pausada)"}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="flex items-center gap-4">
            {atualizadoEm && (
              <span className="text-xs font-medium text-black/45">
                Atualizado às {relogio.format(atualizadoEm)}
              </span>
            )}
            <button
              type="button"
              onClick={atualizar}
              className="inline-flex items-center gap-2 rounded-full bg-herval-verde px-5 py-2.5 text-sm font-extrabold text-herval-preto transition-colors hover:bg-herval-verdeEscuro"
            >
              <RefreshCw className="h-4 w-4" />
              Atualizar
            </button>
          </div>
        </div>
      </section>

      {/* Vale para as duas abas: ambas listam as mesmas clínicas. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={mostrarSemAtividade}
          onClick={() => setMostrarSemAtividade((v) => !v)}
          className="inline-flex items-center gap-3 text-sm font-bold text-herval-preto"
        >
          <span
            className={[
              "relative h-6 w-11 shrink-0 rounded-full transition-colors",
              mostrarSemAtividade ? "bg-herval-verde" : "bg-black/15",
            ].join(" ")}
          >
            <span
              className={[
                "absolute top-0.5 h-5 w-5 rounded-full bg-herval-branco shadow-card transition-all",
                mostrarSemAtividade ? "left-[1.375rem]" : "left-0.5",
              ].join(" ")}
            />
          </span>
          Mostrar clínicas sem atividade
        </button>

        {aba === "funil" && escondidas > 0 && !mostrarSemAtividade && (
          <span className="text-xs font-medium text-black/45">
            {escondidas}{" "}
            {escondidas === 1 ? "clínica escondida" : "clínicas escondidas"} por
            não ter movimento no período
          </span>
        )}
      </div>

      {aba === "fila" ? (
        <PainelFilaAtendimento
          faixa={faixa}
          clinicas={clinicasFiltradas}
          mostrarSemAtividade={mostrarSemAtividade}
          dados={dados}
          leads={doBanco.leads}
          agendamentos={doBanco.agendamentos}
          // O instante de agora, e não a meia-noite de hoje: a espera pelo
          // primeiro contato é contada em minutos.
          agora={atualizadoEm ?? hoje}
        />
      ) : (
        <div className="space-y-8">
          {/* KPIs */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7">
            <Kpi
              rotulo="Leads"
              valor={formatarNumero(resumo.leads)}
              detalhe={`de qualquer origem · ${formatarNumero(resumo.qualificados)} qualificados · ${formatarNumero(resumo.responderam)} responderam${
                resumo.leadsPagos > 0
                  ? ` · ${formatarNumero(resumo.leadsPagos)} de campanha paga`
                  : ""
              }${
                resumo.foraDaConta > 0
                  ? ` · ${formatarNumero(resumo.foraDaConta)} em "Outros Contatos" ${resumo.foraDaConta === 1 ? "ficou" : "ficaram"} fora: ali não é paciente`
                  : ""
              }`}
            />
            <Kpi
              rotulo="Agendados (funil)"
              valor={formatarNumero(resumo.agendadosFunil)}
              detalhe={`${formatarNumero(resumo.consultaFutura)} com consulta futura${
                resumo.agendadosOnline > 0
                  ? ` · ${formatarNumero(resumo.agendadosOnline)} online e ${formatarNumero(resumo.agendadosFunil - resumo.agendadosOnline)} presenciais`
                  : ""
              }`}
            />
            <Kpi
              rotulo="Taxa de agendamento"
              valor={comPercentual(resumo.taxaAgendamento)}
              detalhe={`${formatarNumero(resumo.agendadosDaSafra)} de ${formatarNumero(resumo.qualificados)} qualificados · meta ${metasPadrao.taxaAgendamento}%${
                resumo.inalcancaveis > 0
                  ? ` · ${formatarNumero(resumo.inalcancaveis)} deles longe demais`
                  : ""
              } · sobre quem respondeu: ${comPercentual(resumo.taxaAgendamentoResponderam)} (${formatarNumero(resumo.agendadosQueResponderam)} de ${formatarNumero(resumo.responderam)})`}
              alerta={
                resumo.taxaAgendamento !== null &&
                resumo.taxaAgendamento < metasPadrao.taxaAgendamento
              }
            />
            <Kpi
              rotulo="Produção de agendamentos"
              valor={formatarNumero(resumo.producao)}
              detalhe="pelo ato de agendar · remarcação conta de novo"
            />
            <Kpi
              rotulo="Comparecimento"
              valor={comPercentual(resumo.showRate)}
              detalhe={
                `${formatarNumero(resumo.compareceram)} de ${formatarNumero(resumo.comDesfecho)} consultas do período com desfecho (compareceu, faltou ou cancelou), pela data da consulta, igual à Agenda · no-show de ${comPercentual(resumo.taxaNoShow)}, que é ${formatarNumero(resumo.faltas)} ${resumo.faltas === 1 ? "falta" : "faltas"} e ${formatarNumero(resumo.cancelados)} ${resumo.cancelados === 1 ? "cancelamento" : "cancelamentos"}` +
                (resumo.aguardandoBaixa > 0
                  ? ` · ${formatarNumero(resumo.aguardandoBaixa)} ${resumo.aguardandoBaixa === 1 ? "consulta já aconteceu e está sem baixa, fora da conta" : "consultas já aconteceram e estão sem baixa, fora da conta"}`
                  : "")
              }
              alerta={
                resumo.showRate !== null &&
                resumo.showRate < metasPadrao.pisoShowRate
              }
            />
            <Kpi
              rotulo="Quem fechou o agendamento"
              valor={`${comPercentual(resumo.percentualIa)} IA`}
              detalhe={
                `${comPercentual(resumo.percentualCrc)} CRC · ${formatarNumero(resumo.fechadosPelaIa)} IA × ${formatarNumero(resumo.fechadosPeloCrc)} CRC` +
                (resumo.fechadosSemRegistro > 0
                  ? ` · ${comPercentual(resumo.percentualSemRegistro)} (${formatarNumero(resumo.fechadosSemRegistro)}) não informado`
                  : "")
              }
            />
            <Kpi
              rotulo="Canal de fechamento"
              valor={`${comPercentual(resumo.percentualLigacao)} Ligação`}
              detalhe={
                `${comPercentual(
                  resumo.percentualLigacao === null
                    ? null
                    : 100 - resumo.percentualLigacao,
                )} WhatsApp · ${formatarNumero(resumo.fechadosPorLigacao)} × ${formatarNumero(resumo.fechadosPorWhatsapp)}` +
                (resumo.comCanalRegistrado <
                resumo.fechadosPelaIa +
                  resumo.fechadosPeloCrc +
                  resumo.fechadosSemRegistro
                  ? ` · ${formatarNumero(
                      resumo.fechadosPelaIa +
                        resumo.fechadosPeloCrc +
                        resumo.fechadosSemRegistro -
                        resumo.comCanalRegistrado,
                    )} sem canal registrado, fora da conta`
                  : "")
              }
            />
          </div>

          {/* Fica fora do card para não esticar a linha inteira de
              indicadores, igual às duas notas abaixo. Antes esta nota
              explicava por que o mesmo lead era contado de dois jeitos em duas
              telas: aqui só entrava campanha paga. Só que a entrada do lead
              grava "WhatsApp" em toda a base, então o recorte deixava a tela
              inteira zerada — as duas telas passaram a contar o mesmo lead, e
              a campanha paga virou coluna. */}
          <p className="-mt-4 flex items-start gap-2 text-xs font-medium leading-relaxed text-black/50">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <span className="font-bold text-herval-preto">Leads</span> conta
              todo lead que entrou no período, de qualquer origem — o mesmo
              número do card <span className="font-bold text-herval-preto">
                Leads
              </span>{" "}
              da Visão Geral. A coluna{" "}
              <span className="font-bold text-herval-preto">Campanha</span> na
              tabela abaixo mostra quantos desses vieram de Meta Ads ou Google
              Ads. Hoje ela fica em zero porque a entrada do lead pelo WhatsApp
              não registra de qual anúncio a pessoa veio; quando passar a
              registrar, a coluna enche sozinha e o resto da conta não muda.
            </span>
          </p>

          <p className="-mt-4 flex items-start gap-2 text-xs font-medium leading-relaxed text-black/50">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <span className="font-bold text-herval-preto">
                Quem fechou o agendamento
              </span>{" "}
              mede quem travou o agendamento. A IA executa o processo
              (follow-up, lembrete, reagendamento) em 100% dos casos, mesmo
              quando quem fecha é o CRC.
            </span>
          </p>

          {/* Mesmo tratamento da nota acima. */}
          <p className="-mt-4 flex items-start gap-2 text-xs font-medium leading-relaxed text-black/50">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <span className="font-bold text-herval-preto">
                Canal de fechamento
              </span>{" "}
              mede como o agendamento foi fechado com o lead: por Ligação
              (direta ou por WhatsApp) ou por mensagem de WhatsApp. É diferente
              de quem fechou — aqui o que importa é o meio, não a pessoa.
              Consulta marcada antes deste campo existir fica fora da conta, e
              não é contada como WhatsApp por eliminação.
            </span>
          </p>

          {/* Pontos de atenção */}
          <PontosDeAtencao
            alertas={alertas}
            visiveis={metasPadrao.alertasVisiveis}
            legenda={`Gerados a partir dos mesmos números das tabelas abaixo, comparados com as metas. Clínicas com menos de ${metasPadrao.amostraMinima} agendamentos no período ficam de fora: percentual sobre volume baixo gera alarme falso.`}
            vazio="Nenhuma clínica fora das metas no período selecionado."
          />

          {/* Tabela A */}
          <Tabela
            titulo="Funil de leads (consultas do período)"
            selo="Métrica oficial de comparecimento"
            legenda={
              'Conta todo lead pela safra — o mês em que chegaram —, de qualquer origem, menos quem está em "Outros Contatos": aquela etapa é onde a clínica guarda quem não é paciente, e ali não há lead para contar nem para desqualificar. A coluna "Campanha" separa quantos vieram de Meta Ads ou Google Ads. "Não qualif." é quem ainda não passou da triagem — está em "Em Contato" — ou foi perdido por clique errado, spam ou procedimento que a clínica não faz; não quer dizer que o lead foi descartado. As consultas contam pela data em que o paciente é atendido, venha o lead de qual safra vier. "Compareceu" é consulta que já aconteceu e o paciente esteve presente; consulta futura ainda não tem desfecho. A % de comparecimento é calculada só sobre as consultas com desfecho — compareceu, faltou ou cancelou: a que já passou e continua sem baixa aparece na coluna "Sem baixa" e fica fora da conta, porque ninguém sabe ainda se o paciente veio.' +
              (resumo.inalcancaveis > 0
                ? ` Dos qualificados do período, ${formatarNumero(resumo.inalcancaveis)} se perderam por "Localização distante": eram leads reais, mas sem como chegar na clínica, e por isso puxam a % de agendamento para baixo.`
                : "")
            }
            cabecalhos={[
              "Clínica",
              "Leads",
              "Campanha",
              "Não qualif.",
              "Qualif.",
              "Agendados (sem cancelamento)",
              "Até a data",
              "Consulta futura",
              "Compareceram",
              "Faltaram",
              "Cancelados",
              "Sem baixa",
              // A base da taxa ao lado dela: 88% sobre 8 consultas não é a
              // mesma informação que 88% sobre 34.
              "Desfecho",
              "% compar.",
              "% agend./qualif.",
            ]}
            vazio={funilVisivel.length === 0}
          >
            {funilVisivel.map((linha) => (
              <tr
                key={linha.clinica.id}
                className="border-t border-black/[0.07]"
              >
                <Nome
                  clinica={linha.clinica.nome}
                  ativa={linha.clinica.ativa}
                />
                <Num>{linha.leads}</Num>
                <Num>{linha.leadsPagos}</Num>
                <Num>{linha.desqualificados}</Num>
                <Num>{linha.qualificados}</Num>
                <Num>{linha.agendados}</Num>
                <Num>{linha.ateAData}</Num>
                <Num>{linha.consultaFutura}</Num>
                <Num>{linha.compareceram}</Num>
                <Num>{linha.faltaram}</Num>
                <Num>{linha.cancelados}</Num>
                <Num alerta={linha.aguardandoBaixa > 0}>
                  {linha.aguardandoBaixa}
                </Num>
                <Num>{linha.comDesfecho}</Num>
                <Num>{comPercentual(linha.taxaComparecimento)}</Num>
                <Num
                  alerta={
                    linha.taxaAgendamento !== null &&
                    linha.qualificados >= metasPadrao.amostraMinima &&
                    linha.taxaAgendamento < metasPadrao.taxaAgendamento
                  }
                >
                  {comPercentual(linha.taxaAgendamento)}
                </Num>
              </tr>
            ))}
            <Total linhas={funilVisivel} colunas={colunasFunil} />
          </Tabela>

          {/* Tabela B */}
          <Tabela
            titulo="Follow — colheita de meses anteriores"
            legenda="Agendamentos feitos dentro do período para leads que chegaram antes dele. É o que a base antiga ainda rende: não precisa de campanha nova, precisa de follow-up. “Compareceram” são as consultas desses agendamentos em que o paciente esteve presente: não é venda, que só existe quando é registrada no lead."
            cabecalhos={[
              "Clínica",
              "Agendados de safra anterior",
              "Compareceram (safra anterior)",
            ]}
            vazio={followVisivel.length === 0}
          >
            {followVisivel.map((linha) => (
              <tr
                key={linha.clinica.id}
                className="border-t border-black/[0.07]"
              >
                <Nome
                  clinica={linha.clinica.nome}
                  ativa={linha.clinica.ativa}
                />
                <Num>{linha.agendadosDeSafraAnterior}</Num>
                <Num>{linha.vendasDeSafraAnterior}</Num>
              </tr>
            ))}
            <Total linhas={followVisivel} colunas={colunasFollow} />
          </Tabela>

          {/* Tabela C */}
          <Tabela
            titulo="Produção de agendamentos (pelo ato de agendar)"
            selo="Trabalho de marcar"
            legenda="Conta pela data em que a equipe marcou, não pela data da consulta: por isso os comparecimentos daqui não batem com a Agenda, e a métrica oficial de comparecimento é o Funil de leads, acima. Se o paciente remarcou, conta de novo — é trabalho feito duas vezes. Show-rate é comparecimentos sobre as consultas com desfecho: compareceu, faltou ou cancelou. No-show é o resto dessa mesma conta — falta e cancelamento juntos, porque nos dois a cadeira ficou vazia —, então as duas taxas são as duas faces do mesmo número (somadas podem dar 99% ou 101%, que é só o arredondamento de cada uma). As consultas futuras e as que já passaram sem baixa ficam fora do cálculo: consulta sem baixa não é falta, é consulta esperando alguém marcar se o paciente veio."
            cabecalhos={[
              "Clínica",
              "Agendamentos",
              "Cancelados",
              "Consulta até a data",
              "Consulta futura",
              "Compareceram",
              "Faltaram",
              "Sem baixa",
              "Desfecho",
              "Show-rate",
            ]}
            vazio={producaoVisivel.length === 0}
          >
            {producaoVisivel.map((linha) => (
              <tr
                key={linha.clinica.id}
                className="border-t border-black/[0.07]"
              >
                <Nome
                  clinica={linha.clinica.nome}
                  ativa={linha.clinica.ativa}
                />
                <Num>{linha.agendamentos}</Num>
                <Num>{linha.cancelados}</Num>
                <Num>{linha.consultaAteAData}</Num>
                <Num>{linha.consultaFutura}</Num>
                <Num>{linha.compareceram}</Num>
                <Num>{linha.faltaram}</Num>
                <Num alerta={linha.aguardandoBaixa > 0}>
                  {linha.aguardandoBaixa}
                </Num>
                <Num>{linha.comDesfecho}</Num>
                <Num
                  alerta={
                    linha.showRate !== null &&
                    linha.comDesfecho >= metasPadrao.amostraMinima &&
                    linha.showRate < metasPadrao.pisoShowRate
                  }
                >
                  {comPercentual(linha.showRate)}
                </Num>
              </tr>
            ))}
            <Total linhas={producaoVisivel} colunas={colunasProducao} />
          </Tabela>

          {/* Qual tabela usar */}
          <section className="rounded-card border border-black/10 bg-black/[0.03] p-5 md:p-8">
            <h2 className="flex items-center gap-2.5 text-base font-extrabold tracking-tight text-herval-preto">
              <Info className="h-4 w-4" />
              Qual tabela usar?
            </h2>
            <dl className="mt-5 grid gap-5 lg:grid-cols-3">
              {[
                {
                  titulo: "Funil de leads",
                  quando: "Para fechar o mês e avaliar a entrada de leads.",
                  texto:
                    "Responde se o lead que entrou virou consulta, e é a métrica oficial de comparecimento: as consultas contam pela data em que o paciente é atendido, a mesma da Agenda e da Visão Geral. Conta todo lead, de qualquer origem, e a coluna Campanha separa o que veio de anúncio pago. O número muda quando alguém antecipa ou adia.",
                },
                {
                  titulo: "Produção de agendamentos",
                  quando: "Para acompanhar a semana de trabalho.",
                  texto:
                    "Responde quanto a equipe marcou nesses dias e quanto disso se sustentou. Conta pela data em que a consulta foi marcada, então não bate com a Agenda: para comparecimento, use o Funil de leads.",
                },
                {
                  titulo: "Follow",
                  quando: "Para saber se a base antiga está rendendo.",
                  texto:
                    "Responde quanto do resultado veio de lead que já estava na casa. Follow alto com funil fraco quer dizer que a operação está segurando o mês sem mídia nova.",
                },
              ].map((item) => (
                <div key={item.titulo}>
                  <dt className="text-sm font-extrabold text-herval-preto">
                    {item.titulo}
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-black/60">
                    {item.quando}
                  </dd>
                  <dd className="mt-1.5 text-sm font-medium leading-relaxed text-black/55">
                    {item.texto}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}

// --- Rodapés de total ------------------------------------------------------

const colunasFunil: Coluna<LinhaFunil>[] = [
  { tipo: "soma", valor: (l) => l.leads },
  { tipo: "soma", valor: (l) => l.leadsPagos },
  { tipo: "soma", valor: (l) => l.desqualificados },
  { tipo: "soma", valor: (l) => l.qualificados },
  { tipo: "soma", valor: (l) => l.agendados },
  { tipo: "soma", valor: (l) => l.ateAData },
  { tipo: "soma", valor: (l) => l.consultaFutura },
  { tipo: "soma", valor: (l) => l.compareceram },
  { tipo: "soma", valor: (l) => l.faltaram },
  { tipo: "soma", valor: (l) => l.cancelados },
  { tipo: "soma", valor: (l) => l.aguardandoBaixa },
  { tipo: "soma", valor: (l) => l.comDesfecho },
  { tipo: "taxa", parte: (l) => l.compareceram, total: (l) => l.comDesfecho },
  {
    tipo: "taxa",
    parte: (l) => l.agendadosDaSafra,
    total: (l) => l.qualificados,
  },
];

const colunasFollow: Coluna<LinhaFollow>[] = [
  { tipo: "soma", valor: (l) => l.agendadosDeSafraAnterior },
  { tipo: "soma", valor: (l) => l.vendasDeSafraAnterior },
];

const colunasProducao: Coluna<LinhaProducao>[] = [
  { tipo: "soma", valor: (l) => l.agendamentos },
  { tipo: "soma", valor: (l) => l.cancelados },
  { tipo: "soma", valor: (l) => l.consultaAteAData },
  { tipo: "soma", valor: (l) => l.consultaFutura },
  { tipo: "soma", valor: (l) => l.compareceram },
  { tipo: "soma", valor: (l) => l.faltaram },
  { tipo: "soma", valor: (l) => l.aguardandoBaixa },
  { tipo: "soma", valor: (l) => l.comDesfecho },
  {
    tipo: "taxa",
    parte: (l) => l.compareceram,
    total: (l) => l.comDesfecho,
  },
];
