"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Info,
  MessageCircle,
  Phone,
  RefreshCw,
  X,
} from "lucide-react";
import {
  dataCompleta,
  dataDoDia,
  diaEMes,
  horaDentroDoHorario,
  horariosGrade,
  inicioDaSemana,
  inicioDoDia,
  intervaloDaSemana,
  mesmaData,
  nomesCurtosDosDias,
  nomesDosDias,
  rotuloDaConsulta,
  somarDias,
  textoDoDia,
  type RotuloDaConsulta,
} from "@/data/agenda";
import type {
  Consulta,
  DadosDaAgenda,
  HorarioOcupado,
  LeadDaAgenda,
} from "@/lib/dados/agenda";
import type {
  ClienteDoCadastro,
  EspecialidadeDoCadastro,
  HorarioNaUnidade,
  ProfissionalCadastrado,
  UnidadeDoCadastro,
} from "@/lib/dados/profissionais";
import { definirDesfechoDaConsulta, marcarConsulta } from "@/lib/acoes/agenda";
import AcoesDaConsulta from "@/components/AcoesDaConsulta";
import {
  canaisDeFechamento,
  type CanalDeFechamento,
} from "@/lib/acoes/consultaDoFormulario";
import {
  Aviso,
  botaoPrincipal,
  campoBase,
  rotulo as estiloRotulo,
  useQuandoDerCerto,
} from "@/components/cadastro/comuns";
import { RESULTADO_INICIAL } from "@/lib/acoes/resultadoDoCadastro";
import { rotuloDaEtapa } from "@/data/etapasVisuais";

type Modo = "Dia" | "Semana";

/** Consulta pronta para a grade: o lead junto da consulta dele. */
type ItemAgenda = {
  consulta: Consulta;
  lead: LeadDaAgenda;
  data: Date;
  rotulo: RotuloDaConsulta;
};

const estiloRotuloDaConsulta: Record<RotuloDaConsulta, string> = {
  Agendado: "border border-black/25 text-black/70",
  Confirmado: "bg-herval-verde text-herval-preto",
  Compareceu: "bg-herval-preto text-herval-branco",
  Faltou: "bg-herval-vermelho text-herval-branco",
  Cancelada: "border border-black/25 text-black/40 line-through",
};

type Props = Omit<DadosDaAgenda, "aviso">;

export default function PainelAgenda({
  consultas,
  leads,
  candidatos,
  pessoas,
  clientes,
  procedimentos,
  ocupados,
  clientesComGoogleAgenda,
  falha,
}: Props) {
  // A data só é lida depois que a tela monta, para o servidor e o navegador
  // nunca renderizarem dias diferentes.
  const [hoje, setHoje] = useState<Date | null>(null);
  const [referencia, setReferencia] = useState<Date | null>(null);
  // Declarado antes do efeito porque é lá que o modo inicial é decidido.
  const [modo, setModo] = useState<Modo>("Semana");

  useEffect(() => {
    const agora = inicioDoDia(new Date());
    setHoje(agora);
    setReferencia(agora);

    /**
     * No celular a tela começa no dia, não na semana.
     *
     * Sete dias não cabem numa tela de 390px de jeito nenhum: a grade da
     * semana precisa de 1024px e vira rolagem lateral obrigatória. O dia tem
     * uma coluna por profissional, e a maioria das clínicas tem de um a três —
     * esse cabe. O botão "Semana" continua ali para quem quiser, com a mesma
     * rolagem de antes.
     *
     * A escolha é só no primeiro desenho, e por isso mora aqui junto com a
     * data: as duas coisas dependem do navegador e o servidor não tem como
     * saber nenhuma delas. Trocar de modo depois é do usuário, e o tamanho da
     * tela não volta a mandar.
     *
     * O corte de 768px é o mesmo do menu em gaveta: é a largura em que o
     * painel deixa de ser tela de celular.
     */
    if (window.matchMedia("(max-width: 767px)").matches) setModo("Dia");
  }, []);

  const [filtroUnidade, setFiltroUnidade] = useState<"todas" | number>("todas");
  const [filtroPessoa, setFiltroPessoa] = useState<"todos" | number>("todos");
  const [formAberto, setFormAberto] = useState(false);
  const [avisoSincronizar, setAvisoSincronizar] = useState(false);

  const unidades = useMemo(() => unidadesDosClientes(clientes), [clientes]);
  const unidadePorId = useMemo(
    () => new Map(unidades.map((u) => [u.id, u])),
    [unidades],
  );
  const leadPorId = useMemo(
    () => new Map(leads.map((l) => [l.id, l])),
    [leads],
  );
  const pessoaPorId = useMemo(
    () => new Map(pessoas.map((p) => [p.id, p])),
    [pessoas],
  );
  const procedimentoPorId = useMemo(
    () => new Map(procedimentos.map((p) => [p.id, p])),
    [procedimentos],
  );

  /** Só gente ativa pode receber consulta nova. */
  const equipeAtiva = useMemo(() => pessoas.filter((p) => p.ativo), [pessoas]);

  /** As unidades que a grade está olhando agora. */
  const unidadesVisiveis = useMemo(
    () =>
      filtroUnidade === "todas"
        ? unidades.map((u) => u.id)
        : [filtroUnidade as number],
    [filtroUnidade, unidades],
  );

  /**
   * De quais clientes é a grade agora.
   *
   * O filtro da tela é por unidade, mas a Google Agenda é por cliente: é esta
   * tradução que impede a agenda de uma clínica de aparecer dentro de outra.
   */
  const clientesVisiveis = useMemo(
    () =>
      new Set(
        unidadesVisiveis
          .map((id) => unidadePorId.get(id)?.clienteId)
          .filter((id): id is number => typeof id === "number"),
      ),
    [unidadesVisiveis, unidadePorId],
  );

  /** Quem atende em alguma das unidades visíveis. */
  const pessoasVisiveis = useMemo(() => {
    const naUnidade = equipeAtiva.filter((p) =>
      p.unidades.some((u) => unidadesVisiveis.includes(u.id)),
    );
    return filtroPessoa === "todos"
      ? naUnidade
      : naUnidade.filter((p) => p.id === filtroPessoa);
  }, [equipeAtiva, unidadesVisiveis, filtroPessoa]);

  const itens = useMemo<ItemAgenda[]>(
    () =>
      consultas
        .filter((c) => c.status !== "Cancelada" && c.hora !== null)
        .filter((c) => unidadesVisiveis.includes(c.unidadeId))
        .filter(
          (c) => filtroPessoa === "todos" || c.profissionalId === filtroPessoa,
        )
        .map((consulta) => {
          const lead = leadPorId.get(consulta.leadId);
          if (!lead) return null;
          return {
            consulta,
            lead,
            data: dataDoDia(consulta.dia),
            rotulo: rotuloDaConsulta(consulta),
          };
        })
        .filter((item): item is ItemAgenda => item !== null),
    [consultas, unidadesVisiveis, filtroPessoa, leadPorId],
  );

  /**
   * Quem está sem data marcada. Inclui quem faltou: a consulta dele existe, mas
   * está encerrada, então ele precisa de horário novo. Quem já compareceu não
   * entra — a consulta dele acabou.
   */
  const semHorario = useMemo(() => {
    const comConsultaAberta = new Set(
      consultas.filter((c) => c.status === "Agendada").map((c) => c.leadId),
    );
    return leads.filter(
      (lead) =>
        lead.etapa !== "Comparecimento" &&
        lead.etapa !== "Reagendamento" &&
        !comConsultaAberta.has(lead.id),
    );
  }, [leads, consultas]);

  if (falha) {
    return (
      <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
        <p className="text-sm font-medium text-black/60">{falha}</p>
      </div>
    );
  }

  if (!hoje || !referencia) {
    return (
      <p className="text-sm font-medium text-black/45">
        Carregando a agenda...
      </p>
    );
  }

  const domingo = inicioDaSemana(referencia);
  const diasVisiveis =
    modo === "Semana"
      ? Array.from({ length: 7 }, (_, i) => somarDias(domingo, i))
      : [referencia];

  const itensVisiveis = itens.filter((item) =>
    diasVisiveis.some((dia) => mesmaData(dia, item.data)),
  );

  const diasVisiveisEmTexto = new Set(diasVisiveis.map(textoDoDia));
  /**
   * O cliente que a grade está olhando, quando é um só.
   *
   * Nulo em "Todas as unidades", e é de propósito: a Google Agenda é de uma
   * clínica, e misturar a de várias numa grade só faria parecer que o horário
   * ocupado de uma pertence à outra. Com mais de um cliente na tela, os blocos
   * do Google ficam de fora e só as consultas aparecem.
   */
  const clienteNaTela =
    clientesVisiveis.size === 1 ? [...clientesVisiveis][0] : null;

  const ocupadosVisiveis =
    clienteNaTela === null
      ? []
      : ocupados.filter(
          (o) =>
            o.clienteId === clienteNaTela && diasVisiveisEmTexto.has(o.dia),
        );

  const googleAgendaNaTela =
    clienteNaTela !== null && clientesComGoogleAgenda.includes(clienteNaTela);

  const horasDaGrade = linhasDaGrade(itensVisiveis, ocupadosVisiveis);

  function navegar(passo: number) {
    setReferencia((atual) =>
      atual ? somarDias(atual, modo === "Semana" ? passo * 7 : passo) : atual,
    );
  }

  return (
    <div className="space-y-7">
      {/* Barra de controles */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full border border-black/15 bg-herval-branco p-1">
            {(["Dia", "Semana"] as Modo[]).map((opcao) => {
              const ativo = opcao === modo;
              return (
                <button
                  key={opcao}
                  type="button"
                  onClick={() => setModo(opcao)}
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

          <div className="inline-flex items-center gap-1 rounded-full border border-black/15 bg-herval-branco p-1">
            <button
              type="button"
              onClick={() => navegar(-1)}
              aria-label={
                modo === "Semana" ? "Semana anterior" : "Dia anterior"
              }
              className="rounded-full p-2 text-black/60 transition-colors hover:bg-black/5 hover:text-herval-preto"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setReferencia(hoje)}
              className="rounded-full px-3 py-1.5 text-sm font-bold text-black/70 transition-colors hover:bg-black/5 hover:text-herval-preto"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => navegar(1)}
              aria-label={modo === "Semana" ? "Próxima semana" : "Próximo dia"}
              className="rounded-full p-2 text-black/60 transition-colors hover:bg-black/5 hover:text-herval-preto"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <label className="inline-flex items-center gap-2">
            <span className="sr-only">Unidade</span>
            <select
              value={filtroUnidade}
              onChange={(e) => {
                setFiltroUnidade(
                  e.target.value === "todas" ? "todas" : Number(e.target.value),
                );
                // Trocar de unidade pode deixar de fora a pessoa filtrada, e a
                // grade ficaria vazia sem explicação nenhuma na tela.
                setFiltroPessoa("todos");
              }}
              className={estiloFiltro}
            >
              <option value="todas">Todas as unidades</option>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.clienteNome} · {u.nome}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-2">
            <span className="sr-only">Profissional</span>
            <select
              value={filtroPessoa}
              onChange={(e) =>
                setFiltroPessoa(
                  e.target.value === "todos" ? "todos" : Number(e.target.value),
                )
              }
              className={estiloFiltro}
            >
              <option value="todos">Todos os profissionais</option>
              {equipeAtiva
                .filter((p) =>
                  p.unidades.some((u) => unidadesVisiveis.includes(u.id)),
                )
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setAvisoSincronizar((v) => !v)}
            aria-expanded={avisoSincronizar}
            className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-herval-branco px-4 py-2.5 text-sm font-bold text-black/65 transition-colors hover:border-herval-verde hover:bg-herval-verde/10 hover:text-herval-preto"
          >
            <RefreshCw className="h-4 w-4" />
            Sincronizar Agenda
          </button>

          <button
            type="button"
            onClick={() => setFormAberto((v) => !v)}
            aria-expanded={formAberto}
            className="inline-flex items-center gap-2 rounded-full bg-herval-verde px-5 py-2.5 text-sm font-extrabold text-herval-preto transition-colors hover:bg-herval-verdeEscuro"
          >
            <CalendarPlus className="h-4 w-4" />
            Nova Consulta
          </button>
        </div>
      </div>

      {avisoSincronizar && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-card border border-black/10 bg-herval-branco p-5 shadow-card"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-black/45" />
          <div className="text-sm font-medium text-black/65">
            {clienteNaTela === null && clientesComGoogleAgenda.length > 0 ? (
              <>
                <p className="font-bold text-herval-preto">
                  A tela está mostrando mais de um cliente.
                </p>
                <p className="mt-1.5">
                  Os horários da Google Agenda são de uma clínica só, então
                  aparecem quando você escolhe a unidade dela no filtro acima.
                  Aqui a grade mostra apenas as consultas que o CRC e a Helô
                  marcaram.
                </p>
              </>
            ) : googleAgendaNaTela ? (
              <>
                <p className="font-bold text-herval-preto">
                  Sincronizado com o Google Agenda, atualizado a cada 10
                  minutos.
                </p>
                <p className="mt-1.5">
                  Os blocos cinza &quot;Ocupado&quot; vêm da Google Agenda da
                  clínica — pode ser paciente que marcou por fora ou compromisso
                  pessoal de quem atende. Eles não são consulta do CRM e não
                  abrem nada ao clicar. As consultas coloridas são as que o CRC
                  e a Helô marcam aqui.
                </p>
              </>
            ) : (
              <>
                <p className="font-bold text-herval-preto">
                  Nada foi sincronizado com sistema de fora.
                </p>
                <p className="mt-1.5">
                  As consultas desta tela são as que o CRC e a Helô marcam aqui,
                  e ficam gravadas. A sincronização com Clinicorp, Simples
                  Dental ou Dental Office fica disponível quando a integração
                  for conectada na tela de Integrações.
                </p>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setAvisoSincronizar(false)}
            aria-label="Fechar aviso"
            className="ml-auto shrink-0 rounded-full p-1 text-black/40 transition-colors hover:bg-black/5 hover:text-herval-preto"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {formAberto && (
        <FormularioNovaConsulta
          candidatos={candidatos}
          aguardando={semHorario}
          consultas={consultas}
          clientes={clientes}
          unidades={unidades}
          equipe={equipeAtiva}
          procedimentos={procedimentos}
          diaSugerido={textoDoDia(referencia)}
          aoMarcar={() => setFormAberto(false)}
          aoFechar={() => setFormAberto(false)}
        />
      )}

      {/* Título do período e resumo */}
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-herval-preto">
          {modo === "Semana"
            ? intervaloDaSemana(domingo)
            : dataCompleta(referencia)}
        </h2>
        <p className="mt-1 text-sm font-medium text-black/55">
          <span className="font-extrabold text-herval-preto">
            {itensVisiveis.length}
          </span>{" "}
          {itensVisiveis.length === 1 ? "consulta" : "consultas"} no período ·{" "}
          {leads.length} leads em Agendamento ou Comparecimento no Funil
        </p>
      </div>

      {modo === "Semana" ? (
        <GradeSemana
          dias={diasVisiveis}
          horas={horasDaGrade}
          hoje={hoje}
          itens={itens}
          ocupados={ocupadosVisiveis}
          pessoaPorId={pessoaPorId}
          unidadePorId={unidadePorId}
          procedimentoPorId={procedimentoPorId}
        />
      ) : (
        <GradeDia
          dia={referencia}
          horas={horasDaGrade}
          itens={itens}
          ocupados={ocupadosVisiveis}
          pessoas={pessoasVisiveis}
          unidadesVisiveis={unidadesVisiveis}
          pessoaPorId={pessoaPorId}
          unidadePorId={unidadePorId}
          procedimentoPorId={procedimentoPorId}
        />
      )}
    </div>
  );
}

const estiloFiltro =
  "rounded-full border border-black/15 bg-herval-branco px-4 py-2.5 text-sm font-bold text-herval-preto outline-none transition-colors focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20";

/**
 * Todas as unidades, de todos os clientes. Cada uma já sabe de quem é — o nome
 * do cliente vem junto da leitura do cadastro.
 */
function unidadesDosClientes(clientes: ClienteDoCadastro[]) {
  return clientes.flatMap((cliente) => cliente.unidades);
}

/**
 * As linhas de hora que a grade desenha.
 *
 * Começa na faixa de funcionamento e cresce para caber consulta fora dela: a
 * Helô pode marcar 19:30 se a clínica combinar assim, e uma linha que não existe
 * na grade seria uma consulta invisível na tela.
 */
function linhasDaGrade(itens: ItemAgenda[], ocupados: HorarioOcupado[]) {
  const horas = new Set(horariosGrade);
  for (const item of itens) {
    if (item.consulta.hora) horas.add(`${item.consulta.hora.slice(0, 2)}:00`);
  }
  // O que está ocupado na Google Agenda cresce a grade pelo mesmo motivo: um
  // compromisso às 19:30 fora da faixa de funcionamento não pode ficar
  // invisível. Entra toda hora cheia do início ao fim do bloco — não só a
  // primeira — senão um fechamento de agenda das 10h às 22h (cirurgia,
  // feriado, recesso) não teria nem linha pra aparecer depois das 10h.
  for (const ocupado of ocupados) {
    const inicio = Number(ocupado.hora.slice(0, 2));
    const fim = ocupado.horaFim ? Number(ocupado.horaFim.slice(0, 2)) : inicio;
    for (let h = inicio; h <= fim; h++) {
      horas.add(`${String(h).padStart(2, "0")}:00`);
    }
  }
  return [...horas].sort();
}

function paraMinutos(horaCheia: string) {
  const [h, m] = horaCheia.split(":").map(Number);
  return h * 60 + (m || 0);
}

/**
 * Esta linha da grade (uma hora cheia) cai dentro do intervalo ocupado,
 * mesmo que o bloco tenha começado numa hora anterior. Sem isso, um
 * fechamento de agenda de várias horas (cirurgia, feriado, recesso) só
 * aparecia na primeira hora, e o resto do dia parecia livre por engano.
 */
function ocupadoNoIntervalo(ocupado: HorarioOcupado, hora: string) {
  const inicioLinha = paraMinutos(hora);
  const fimLinha = inicioLinha + 60;
  const inicioOcupado = paraMinutos(ocupado.hora);
  const fimOcupado =
    ocupado.horaFim && ocupado.horaFim !== ocupado.hora
      ? paraMinutos(ocupado.horaFim)
      : inicioOcupado + 1;
  return inicioOcupado < fimLinha && fimOcupado > inicioLinha;
}

/** A linha onde o cartão com o título e o horário completo é mostrado. */
function ocupadoNaLinha(ocupado: HorarioOcupado, hora: string) {
  return ocupado.hora.slice(0, 2) === hora.slice(0, 2);
}

/**
 * Um bloco do que está ocupado na Google Agenda.
 *
 * Cinza, sem botão e sem nada de lead de propósito: não é consulta do CRM, é só
 * a marca de que aquela faixa não está livre. Clicar não abre nada porque não
 * existe consulta nossa por trás — pode ser paciente que marcou por fora ou
 * compromisso pessoal de quem atende.
 */
function BlocoOcupado({ ocupado }: { ocupado: HorarioOcupado }) {
  const faixa =
    ocupado.horaFim && ocupado.horaFim !== ocupado.hora
      ? `${ocupado.hora} às ${ocupado.horaFim}`
      : ocupado.hora;

  return (
    <div
      title={`Ocupado na Google Agenda · ${faixa}${ocupado.titulo ? ` · ${ocupado.titulo}` : ""}`}
      className="rounded-controle border border-dashed border-black/20 bg-black/[0.06] px-2 py-1.5"
    >
      <p className="text-[0.65rem] font-bold uppercase tracking-wide text-black/40">
        Ocupado
      </p>
      <p className="truncate text-xs font-bold text-black/55">
        {ocupado.titulo ?? "Sem título"}
      </p>
      <p className="text-[0.65rem] font-medium tabular-nums text-black/40">
        {faixa}
      </p>
    </div>
  );
}

/**
 * A continuação de um bloco ocupado nas horas depois da primeira — mesma
 * faixa cinza, sem repetir o título e o horário em toda linha.
 */
function BlocoOcupadoContinuacao({ ocupado }: { ocupado: HorarioOcupado }) {
  const faixa =
    ocupado.horaFim && ocupado.horaFim !== ocupado.hora
      ? `${ocupado.hora} às ${ocupado.horaFim}`
      : ocupado.hora;

  return (
    <div
      title={`Ocupado na Google Agenda · ${faixa}${ocupado.titulo ? ` · ${ocupado.titulo}` : ""}`}
      className="h-full min-h-[2.25rem] rounded-controle border border-dashed border-black/10 bg-black/[0.04]"
    />
  );
}

/**
 * A consulta cai nesta linha da grade.
 *
 * Compara só a hora cheia porque a linha é de uma hora e a consulta pode estar
 * em qualquer minuto: quem marca 09:30 aparece na faixa das 9, com o horário
 * exato escrito no cartão.
 */
function naLinha(consulta: Consulta, hora: string) {
  return (consulta.hora ?? "").slice(0, 2) === hora.slice(0, 2);
}

/**
 * Verdadeiro quando a pessoa atende naquele dia e naquela hora, em alguma das
 * unidades que a grade está olhando.
 *
 * Sem horário cadastrado devolve verdadeiro: quem não informou não tem hora
 * proibida. É o que faz a grade escurecer apenas o que a agência de fato
 * cadastrou, em vez de escurecer tudo de quem ainda não preencheu.
 */
function atendeNaHora(
  pessoa: ProfissionalCadastrado,
  dia: Date,
  hora: string,
  unidadesVisiveis: number[],
) {
  const horarios = pessoa.horarios.filter((h) =>
    unidadesVisiveis.includes(h.unidadeId),
  );
  if (horarios.length === 0) return true;

  return horarios.some((horario) => atendeNesteHorario(horario, dia, hora));
}

/** 1 é segunda e 7 é domingo, como o cadastro guarda. */
function diaDaSemanaDoCadastro(dia: Date) {
  const doJavascript = dia.getDay();
  return doJavascript === 0 ? 7 : doJavascript;
}

function atendeNesteHorario(
  horario: HorarioNaUnidade,
  dia: Date,
  hora: string,
) {
  const noDia =
    horario.dias.length === 0 ||
    horario.dias.includes(diaDaSemanaDoCadastro(dia));
  return noDia && horaDentroDoHorario(hora, horario.inicio, horario.fim);
}

/**
 * O que impede de marcar naquele dia e hora, em uma frase — ou nulo quando não
 * impede nada.
 *
 * São as duas conferências que o servidor repete em `conferirCombinacao` e em
 * `marcarConsulta`: horário já ocupado pela mesma pessoa, e horário fora do
 * expediente dela. Aqui é só para a equipe ver antes de clicar; quem recusa de
 * verdade é o servidor, que é o único que vê o banco no momento da gravação.
 */
function conferirHorarioNaTela({
  pessoa,
  unidadeId,
  dia,
  hora,
  leadId,
  consultas,
}: {
  pessoa: ProfissionalCadastrado | undefined;
  unidadeId: number | undefined;
  dia: string;
  hora: string;
  leadId: number | "";
  consultas: Consulta[];
}): string | null {
  if (!pessoa || dia === "") return null;

  // A consulta em aberto do próprio lead não é choque: ela é a que vai ser
  // remarcada para este horário.
  if (
    hora !== "" &&
    consultas.some(
      (c) =>
        c.status === "Agendada" &&
        c.profissionalId === pessoa.id &&
        c.dia === dia &&
        c.hora === hora &&
        c.leadId !== leadId,
    )
  ) {
    return `${primeiroNome(pessoa.nome)} já tem consulta marcada nesse dia às ${hora}. Escolha outro horário ou outro profissional.`;
  }

  if (unidadeId === undefined) return null;

  const horarios = pessoa.horarios.filter((h) => h.unidadeId === unidadeId);
  if (horarios.length === 0) return null;

  const data = dataDoDia(dia);
  const doDia = horarios.filter(
    (h) => h.dias.length === 0 || h.dias.includes(diaDaSemanaDoCadastro(data)),
  );

  if (doDia.length === 0) {
    return `${primeiroNome(pessoa.nome)} não atende ${nomesDosDias[data.getDay()].toLowerCase()} nessa unidade. Escolha outro dia ou outro profissional.`;
  }

  if (hora === "") return null;

  if (!doDia.some((h) => horaDentroDoHorario(hora, h.inicio, h.fim))) {
    const faixas = doDia
      .map((h) => (h.inicio && h.fim ? `${h.inicio} às ${h.fim}` : null))
      .filter((f): f is string => f !== null)
      .join(", ");
    return `${primeiroNome(pessoa.nome)} atende ${faixas} nessa unidade. Escolha um horário dentro do expediente.`;
  }

  return null;
}

type Buscadores = {
  pessoaPorId: Map<number, ProfissionalCadastrado>;
  unidadePorId: Map<number, UnidadeDoCadastro>;
  procedimentoPorId: Map<number, EspecialidadeDoCadastro>;
};

/** Grade semanal: linhas de hora, colunas de dia. */
function GradeSemana({
  dias,
  horas,
  hoje,
  itens,
  ocupados,
  ...buscadores
}: {
  dias: Date[];
  horas: string[];
  hoje: Date;
  itens: ItemAgenda[];
  ocupados: HorarioOcupado[];
} & Buscadores) {
  return (
    /*
      As margens negativas anulam a folga da área de conteúdo para a grade
      poder correr de ponta a ponta, e precisam bater com ela. Estavam em
      `-mx-6`/`md:-mx-10` de quando a folga era `px-6`/`md:px-10`; hoje ela é
      `p-3` (ver `app/(painel)/layout.tsx`), e a diferença fazia a grade sangrar
      12px no celular e 28px no computador, entrando por baixo do menu lateral.

      A semana continua pedindo 1024px: sete dias não cabem numa tela de
      celular de jeito nenhum, e por isso o telefone abre no modo "Dia".
    */
    <div className="-mx-3 overflow-x-auto px-3 pb-2">
      <div className="min-w-[64rem] overflow-hidden rounded-card border border-black/10 bg-herval-branco shadow-card">
        {/* Cabeçalho dos dias */}
        <div className="grid grid-cols-[5rem_repeat(7,minmax(0,1fr))] border-b border-black/10 bg-black/[0.03]">
          <div className="px-3 py-3" />
          {dias.map((dia) => {
            const ehHoje = mesmaData(dia, hoje);
            return (
              <div
                key={dia.toISOString()}
                className={[
                  "border-l border-black/10 px-3 py-3 text-center",
                  ehHoje ? "bg-herval-verde/20" : "",
                ].join(" ")}
              >
                <p className="text-xs font-bold uppercase tracking-wide text-black/45">
                  {nomesCurtosDosDias[dia.getDay()]}
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-herval-preto">
                  {diaEMes(dia)}
                </p>
              </div>
            );
          })}
        </div>

        {horas.map((hora) => (
          <div
            key={hora}
            className="grid grid-cols-[5rem_repeat(7,minmax(0,1fr))] border-b border-black/[0.07] last:border-b-0"
          >
            <div className="px-3 py-3 text-xs font-bold tabular-nums text-black/40">
              {hora}
            </div>

            {dias.map((dia) => {
              const doDia = itens.filter(
                (item) =>
                  mesmaData(item.data, dia) && naLinha(item.consulta, hora),
              );
              const ocupadosDoDia = ocupados.filter(
                (o) => o.dia === textoDoDia(dia) && ocupadoNoIntervalo(o, hora),
              );

              return (
                <div
                  key={dia.toISOString()}
                  className="min-h-[3.5rem] space-y-1.5 border-l border-black/10 p-1.5"
                >
                  {doDia.map((item) => (
                    <CartaoConsulta
                      key={item.consulta.id}
                      item={item}
                      compacto
                      {...buscadores}
                    />
                  ))}
                  {ocupadosDoDia.map((ocupado) =>
                    ocupadoNaLinha(ocupado, hora) ? (
                      <BlocoOcupado key={ocupado.id} ocupado={ocupado} />
                    ) : (
                      <BlocoOcupadoContinuacao
                        key={`${ocupado.id}-cont`}
                        ocupado={ocupado}
                      />
                    ),
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Grade do dia: linhas de hora, colunas de profissional. */
function GradeDia({
  dia,
  horas,
  itens,
  ocupados,
  pessoas,
  unidadesVisiveis,
  ...buscadores
}: {
  dia: Date;
  horas: string[];
  itens: ItemAgenda[];
  ocupados: HorarioOcupado[];
  pessoas: ProfissionalCadastrado[];
  unidadesVisiveis: number[];
} & Buscadores) {
  const doDia = itens.filter((item) => mesmaData(item.data, dia));

  /**
   * O que está ocupado na Google Agenda ganha coluna própria, do jeito que "A
   * definir" ganha: não pertence a profissional nenhum — pode ser paciente que
   * marcou por fora ou compromisso pessoal — e enfiar isso na coluna de alguém
   * diria uma coisa que a gente não sabe.
   */
  const ocupadosDoDia = ocupados.filter((o) => o.dia === textoDoDia(dia));
  const mostrarOcupados = ocupadosDoDia.length > 0;

  /**
   * Consulta sem profissional definido não cabe em coluna de ninguém, e some da
   * vista do dia se a gente não contar. A coluna "A definir" só aparece quando
   * existe alguma.
   */
  const semPessoa = doDia.filter(
    (item) => item.consulta.profissionalId === null,
  );
  const colunas: (ProfissionalCadastrado | null)[] = [
    ...pessoas,
    ...(semPessoa.length > 0 ? [null] : []),
  ];

  if (colunas.length === 0 && !mostrarOcupados) {
    return (
      <p className="rounded-card border border-black/10 bg-herval-branco px-5 py-6 text-sm font-medium text-black/55 shadow-card">
        Nenhum profissional ativo atende nas unidades filtradas. Cadastre quem
        atende em Clientes, ou troque o filtro de unidade.
      </p>
    );
  }

  /**
   * Cada coluna tem um mínimo próprio de 8rem em vez de poder encolher até
   * zero. É isso que deixa a grade do dia caber no celular sem virar papa:
   * com um ou dois profissionais ela entra inteira numa tela de 390px, e com
   * muitos ela cresce e rola de lado — rolagem é ruim, coluna de 40px com o
   * nome do paciente dentro é pior.
   *
   * No computador não muda nada: a moldura tem no mínimo 64rem e, com até
   * sete colunas, a fatia natural de cada uma já passa de 8rem, então o `1fr`
   * continua mandando como antes.
   */
  const gradeDeColunas = `5rem repeat(${colunas.length + (mostrarOcupados ? 1 : 0)}, minmax(8rem,1fr))`;

  return (
    /* Mesma correção de folga da grade da semana: `-mx-3` para bater com o
       `p-3` da área de conteúdo. Mas aqui o `min-w` sai no celular — a grade
       do dia tem uma coluna por profissional, e carregar os 1024px da semana
       obrigava a rolar de lado até para ver um profissional só. */
    <div className="-mx-3 overflow-x-auto px-3 pb-2">
      <div className="overflow-hidden rounded-card border border-black/10 bg-herval-branco shadow-card md:min-w-[64rem]">
        <div
          className="grid border-b border-black/10 bg-black/[0.03]"
          style={{ gridTemplateColumns: gradeDeColunas }}
        >
          <div className="px-3 py-3" />
          {colunas.map((pessoa) => (
            <div
              key={pessoa?.id ?? "a-definir"}
              className="border-l border-black/10 px-3 py-3"
            >
              <p className="text-sm font-extrabold text-herval-preto">
                {pessoa ? pessoa.nome : "A definir"}
              </p>
              <p className="text-xs font-medium text-black/45">
                {pessoa ? pessoa.tipo : "Consultas sem profissional"}
              </p>
            </div>
          ))}
          {mostrarOcupados && (
            <div className="border-l border-black/10 px-3 py-3">
              <p className="text-sm font-extrabold text-black/55">
                Google Agenda
              </p>
              <p className="text-xs font-medium text-black/45">
                Horários já ocupados
              </p>
            </div>
          )}
        </div>

        {horas.map((hora) => (
          <div
            key={hora}
            className="grid border-b border-black/[0.07] last:border-b-0"
            style={{ gridTemplateColumns: gradeDeColunas }}
          >
            <div className="px-3 py-3 text-xs font-bold tabular-nums text-black/40">
              {hora}
            </div>

            {colunas.map((pessoa) => {
              const consultas = doDia.filter(
                (item) =>
                  (item.consulta.profissionalId ?? null) ===
                    (pessoa?.id ?? null) && naLinha(item.consulta, hora),
              );
              const foraDoHorario =
                pessoa !== null &&
                !atendeNaHora(pessoa, dia, hora, unidadesVisiveis)
                  ? pessoa
                  : null;

              return (
                <div
                  key={pessoa?.id ?? "a-definir"}
                  title={
                    foraDoHorario
                      ? `${foraDoHorario.nome} não atende neste horário`
                      : undefined
                  }
                  className={[
                    "min-h-[3.5rem] space-y-1.5 border-l border-black/10 p-1.5",
                    foraDoHorario ? "bg-black/[0.04]" : "",
                  ].join(" ")}
                >
                  {consultas.map((item) => (
                    <CartaoConsulta
                      key={item.consulta.id}
                      item={item}
                      {...buscadores}
                    />
                  ))}
                </div>
              );
            })}

            {mostrarOcupados && (
              <div className="min-h-[3.5rem] space-y-1.5 border-l border-black/10 bg-black/[0.02] p-1.5">
                {ocupadosDoDia
                  .filter((o) => ocupadoNoIntervalo(o, hora))
                  .map((ocupado) =>
                    ocupadoNaLinha(ocupado, hora) ? (
                      <BlocoOcupado key={ocupado.id} ocupado={ocupado} />
                    ) : (
                      <BlocoOcupadoContinuacao
                        key={`${ocupado.id}-cont`}
                        ocupado={ocupado}
                      />
                    ),
                  )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CartaoConsulta({
  item,
  compacto = false,
  pessoaPorId,
  unidadePorId,
  procedimentoPorId,
}: {
  item: ItemAgenda;
  compacto?: boolean;
} & Buscadores) {
  const { consulta, lead } = item;
  const procedimento =
    consulta.especialidadeId === null
      ? undefined
      : procedimentoPorId.get(consulta.especialidadeId);
  const pessoa =
    consulta.profissionalId === null
      ? undefined
      : pessoaPorId.get(consulta.profissionalId);
  const unidade = unidadePorId.get(consulta.unidadeId);

  return (
    <article className="rounded-controle border border-black/10 bg-herval-branco p-2.5 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-extrabold tabular-nums text-herval-preto">
          {consulta.hora === null
            ? "—"
            : textoDoHorario(
                consulta.hora,
                procedimento?.duracaoMinutos ?? null,
              )}
        </p>
        <span
          className={[
            "rounded-full px-2 py-0.5 text-[10px] font-bold",
            estiloRotuloDaConsulta[item.rotulo],
          ].join(" ")}
        >
          {item.rotulo}
        </span>
      </div>

      <p className="mt-1 text-xs font-bold leading-tight text-herval-preto">
        {lead.nome}
      </p>

      {procedimento && (
        <p className="mt-0.5 text-[11px] font-medium leading-tight text-black/50">
          {procedimento.nome}
        </p>
      )}

      {compacto && pessoa && (
        <p className="mt-0.5 text-[11px] font-medium leading-tight text-black/45">
          {primeiroNome(pessoa.nome)}
        </p>
      )}

      {!compacto && (
        <p className="mt-0.5 text-[11px] font-medium leading-tight text-black/45">
          {[lead.telefone, unidade?.nome].filter(Boolean).join(" · ")}
        </p>
      )}

      {consulta.modalidade === "Online" && (
        <p className="mt-1 text-[11px] font-bold leading-snug text-black/70">
          Consulta ON-LINE
        </p>
      )}

      {consulta.paga && (
        <p className="mt-1 text-[11px] font-bold leading-snug text-herval-verde">
          Avaliação paga
        </p>
      )}

      {consulta.observacao && (
        <p className="mt-1 text-[11px] font-medium leading-snug text-black/55">
          {consulta.observacao}
        </p>
      )}

      {consulta.status === "Agendada" && <Desfecho consulta={consulta} />}
      {consulta.status === "Agendada" && (
        <AcoesDaConsulta
          key={`${consulta.id}-${consulta.dia}-${consulta.hora}`}
          consultaId={consulta.id}
          dia={consulta.dia}
          hora={consulta.hora}
          compacto
        />
      )}
    </article>
  );
}

/**
 * Os dois botões de desfecho. Marcar move o lead de etapa sozinho: quem
 * comparece vai para "Comparecimento", quem falta cai em "Reagendamento".
 */
function Desfecho({ consulta }: { consulta: Consulta }) {
  const [estado, executar, enviando] = useActionState(
    definirDesfechoDaConsulta,
    RESULTADO_INICIAL,
  );

  return (
    <form action={executar} className="mt-2 border-t border-black/10 pt-2">
      <input type="hidden" name="id" value={consulta.id} />
      <div className="flex gap-1.5">
        <button
          type="submit"
          name="status"
          value="Compareceu"
          disabled={enviando}
          className="flex-1 rounded bg-herval-verde px-2 py-1 text-[10px] font-extrabold text-herval-preto transition-colors hover:bg-herval-verdeEscuro disabled:opacity-60"
        >
          Compareceu
        </button>
        <button
          type="submit"
          name="status"
          value="Faltou"
          disabled={enviando}
          className="flex-1 rounded border border-black/20 px-2 py-1 text-[10px] font-extrabold text-black/65 transition-colors hover:border-herval-vermelho hover:text-herval-vermelho disabled:opacity-60"
        >
          Faltou
        </button>
      </div>
      {!estado.ok && estado.mensagem !== "" && (
        <p
          role="alert"
          className="mt-1.5 text-[10px] font-bold leading-snug text-herval-vermelho"
        >
          {estado.mensagem}
        </p>
      )}
    </form>
  );
}

/**
 * A hora em que a consulta termina. Não existe no banco: `agendamentos` guarda
 * só o início. A duração vem do cadastro de Especialidades — a mesma que fecha
 * a janela do evento na Google Agenda.
 */
function fimDaConsulta(hora: string, duracaoMinutos: number | null) {
  // Não existe duração padrão: cada clínica e cada procedimento tem a sua.
  // Sem procedimento definido, mostra só o horário de início.
  if (duracaoMinutos === null || duracaoMinutos <= 0) return null;
  const [h, m] = hora.split(":");
  const minutos = (Number(h) * 60 + Number(m) + duracaoMinutos) % 1440;
  const hh = String(Math.floor(minutos / 60)).padStart(2, "0");
  const mm = String(minutos % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function textoDoHorario(hora: string, duracaoMinutos: number | null) {
  const fim = fimDaConsulta(hora, duracaoMinutos);
  return fim === null ? hora : `${hora} às ${fim}`;
}

/** "Dra. Camila Rocha" vira "Dra. Camila", que cabe na coluna do dia. */
function primeiroNome(nome: string) {
  const partes = nome.split(" ");
  return partes.length > 2 ? `${partes[0]} ${partes[1]}` : nome;
}

function FormularioNovaConsulta({
  candidatos,
  aguardando,
  consultas,
  clientes,
  unidades,
  equipe,
  procedimentos,
  diaSugerido,
  aoMarcar,
  aoFechar,
}: {
  candidatos: LeadDaAgenda[];
  /** Quem está em etapa de agenda e sem consulta aberta: vai primeiro na lista. */
  aguardando: LeadDaAgenda[];
  consultas: Consulta[];
  clientes: ClienteDoCadastro[];
  unidades: UnidadeDoCadastro[];
  equipe: ProfissionalCadastrado[];
  procedimentos: EspecialidadeDoCadastro[];
  diaSugerido: string;
  aoMarcar: () => void;
  aoFechar: () => void;
}) {
  const [estado, executar, enviando] = useActionState(
    marcarConsulta,
    RESULTADO_INICIAL,
  );

  // Quem está esperando horário aparece primeiro, e é a escolha inicial: é o
  // caso comum. Os outros continuam na lista porque o lead real entra pelo
  // WhatsApp em "Leads Recebidos", e marcar daqui é o que o move.
  const idsAguardando = new Set(aguardando.map((l) => l.id));
  const outros = candidatos.filter((l) => !idsAguardando.has(l.id));

  const [leadId, setLeadId] = useState<number | "">(
    aguardando[0]?.id ?? candidatos[0]?.id ?? "",
  );
  const [unidadeId, setUnidadeId] = useState<number | "">("");
  const [procedimentoId, setProcedimentoId] = useState<number | "">("");
  const [pessoaId, setPessoaId] = useState<number | "">("");
  const [dia, setDia] = useState(diaSugerido);
  const [hora, setHora] = useState("");
  const [canal, setCanal] = useState<CanalDeFechamento | "">("");
  // Nulo = ainda não escolheu: vale a modalidade da consulta em aberto do lead.
  const [modalidadeEscolhida, setModalidadeEscolhida] = useState<
    "Presencial" | "Online" | null
  >(null);

  useQuandoDerCerto(estado, aoMarcar);

  const lead = candidatos.find((c) => c.id === leadId);
  const cliente = clientes.find((c) => c.id === lead?.clienteId);

  /**
   * A consulta acontece em uma unidade do cliente do lead. Lead sem cliente
   * ainda não tem onde ser atendido, e a lista fica vazia de propósito: melhor
   * do que oferecer a unidade de outra clínica.
   */
  const unidadesDoCliente = cliente
    ? unidades.filter((u) => u.clienteId === cliente.id)
    : [];
  const unidadeEscolhida =
    unidadesDoCliente.find((u) => u.id === unidadeId) ?? unidadesDoCliente[0];

  /** Quem atende naquele lugar. */
  const naUnidade = unidadeEscolhida
    ? equipe.filter((p) => p.unidades.some((u) => u.id === unidadeEscolhida.id))
    : [];

  /**
   * O que dá para marcar ali é o que a equipe daquele lugar realiza — a mesma
   * regra da tela de Atendimento: o que uma clínica atende sai da equipe dela, e
   * não de uma lista à parte que alguém teria de manter igual.
   */
  const idsQueAEquipeRealiza = new Set(
    naUnidade.flatMap((p) => p.especialidades.map((e) => e.id)),
  );
  const oferecidos = procedimentos.filter(
    (p) => p.ativa && idsQueAEquipeRealiza.has(p.id),
  );
  const procedimentoEscolhido =
    oferecidos.find((p) => p.id === procedimentoId) ??
    oferecidos.find((p) => p.id === lead?.especialidadeInteresseId);

  /** Só quem realiza o procedimento escolhido, naquele lugar. */
  const habilitados = procedimentoEscolhido
    ? naUnidade.filter((p) =>
        p.especialidades.some((e) => e.id === procedimentoEscolhido.id),
      )
    : naUnidade;
  const pessoaEscolhida = habilitados.find((p) => p.id === pessoaId);

  const modalidade: "Presencial" | "Online" = !unidadeEscolhida?.aceitaOnline
    ? "Presencial"
    : (modalidadeEscolhida ??
      consultas.find((c) => c.leadId === leadId && c.status === "Agendada")
        ?.modalidade ??
      "Presencial");

  /**
   * O mesmo que o servidor vai conferir na hora de gravar, dito antes de a pessoa
   * clicar. A recusa de verdade é a de lá — esta aqui só evita o clique inútil.
   */
  const impedimento = conferirHorarioNaTela({
    pessoa: pessoaEscolhida,
    unidadeId: unidadeEscolhida?.id,
    dia,
    hora,
    leadId,
    consultas,
  });

  return (
    <section className="rounded-card border border-black/10 bg-herval-branco p-6 shadow-card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-extrabold tracking-tight text-herval-preto">
            Nova consulta
          </h3>
          <p className="mt-1 text-xs font-medium text-black/50">
            Marca um horário para qualquer lead do Funil, em qualquer etapa —
            marcar aqui é o que move o lead para &quot;Agendamento&quot;. Se ele
            já tiver uma consulta em aberto, ela é remarcada.
          </p>
        </div>
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar formulário"
          className="shrink-0 rounded-full p-1 text-black/40 transition-colors hover:bg-black/5 hover:text-herval-preto"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {candidatos.length === 0 ? (
        <p className="mt-5 rounded-controle bg-black/[0.03] px-4 py-4 text-sm font-medium text-black/60">
          Não há nenhum lead cadastrado ainda. A consulta é marcada para um
          lead, e o lead chega pelo WhatsApp ou é cadastrado no Atendimento.
        </p>
      ) : (
        <form action={executar} className="mt-5 space-y-5">
          <div className="grid gap-4 lg:grid-cols-3">
            <Escolha rotulo="Lead" obrigatorio>
              <select
                name="lead"
                value={leadId}
                onChange={(e) => {
                  setLeadId(Number(e.target.value));
                  // O cliente muda, e com ele as unidades e a equipe.
                  setUnidadeId("");
                  setProcedimentoId("");
                  setPessoaId("");
                }}
                className={campoBase}
              >
                {aguardando.length > 0 && (
                  <optgroup label="Esperando horário">
                    {aguardando.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </optgroup>
                )}
                {outros.length > 0 && (
                  <optgroup label="Outros leads do Funil">
                    {outros.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome} · {rotuloDaEtapa(c.etapa)}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </Escolha>

            <Escolha rotulo="Unidade" obrigatorio>
              <select
                name="unidade"
                value={unidadeEscolhida?.id ?? ""}
                onChange={(e) => setUnidadeId(Number(e.target.value))}
                disabled={unidadesDoCliente.length === 0}
                className={campoBase}
              >
                {unidadesDoCliente.length === 0 && (
                  <option value="">Este lead não tem cliente definido</option>
                )}
                {unidadesDoCliente.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
              </select>
            </Escolha>

            <Escolha rotulo="Procedimento">
              <select
                name="procedimento"
                value={procedimentoEscolhido?.id ?? ""}
                onChange={(e) => {
                  setProcedimentoId(
                    e.target.value === "" ? "" : Number(e.target.value),
                  );
                  setPessoaId("");
                }}
                className={campoBase}
              >
                <option value="">A definir</option>
                {oferecidos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </Escolha>

            <Escolha rotulo="Profissional">
              <select
                name="profissional"
                value={pessoaEscolhida?.id ?? ""}
                onChange={(e) =>
                  setPessoaId(
                    e.target.value === "" ? "" : Number(e.target.value),
                  )
                }
                className={campoBase}
              >
                <option value="">A definir</option>
                {habilitados.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </Escolha>

            <Escolha rotulo="Dia" obrigatorio>
              <input
                type="date"
                name="dia"
                value={dia}
                onChange={(e) => setDia(e.target.value)}
                required
                className={campoBase}
              />
            </Escolha>

            <Escolha rotulo="Hora">
              <input
                type="time"
                name="hora"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className={campoBase}
              />
            </Escolha>
          </div>

          {impedimento && (
            <p
              role="status"
              className="rounded-controle border border-herval-vermelho/30 bg-herval-vermelho/5 px-4 py-3 text-xs font-bold leading-snug text-herval-vermelho"
            >
              {impedimento}
            </p>
          )}

          <label className="block">
            <span className={estiloRotulo}>Observação</span>
            <textarea
              name="observacao"
              rows={2}
              maxLength={500}
              placeholder="O que o paciente pediu, o que a clínica precisa lembrar."
              className={campoBase}
            />
          </label>

          {unidadeEscolhida?.aceitaOnline && (
            <Escolha rotulo="Modalidade">
              <select
                name="modalidade"
                value={modalidade}
                onChange={(e) =>
                  setModalidadeEscolhida(
                    e.target.value === "Online" ? "Online" : "Presencial",
                  )
                }
                className={campoBase}
              >
                <option value="Presencial">Presencial</option>
                <option value="Online">ON-LINE</option>
              </select>
            </Escolha>
          )}

          <label className="flex items-center gap-2 text-xs font-bold text-black/70">
            <input type="checkbox" name="pago" value="sim" className="h-4 w-4" />
            Avaliação já paga (ex.: Pix)
          </label>

          <div>
            <span className={estiloRotulo}>Como fechou o agendamento?</span>
            <input type="hidden" name="canal" value={canal} />
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {canaisDeFechamento.map((opcao) => {
                const Icone = opcao === "Ligação" ? Phone : MessageCircle;
                const ativo = canal === opcao;
                return (
                  <button
                    key={opcao}
                    type="button"
                    onClick={() => setCanal(opcao)}
                    aria-pressed={ativo}
                    className={[
                      "inline-flex items-center justify-center gap-1.5 rounded-controle border px-3 py-2 text-xs font-bold transition-colors",
                      ativo
                        ? "border-herval-verde bg-herval-verde/15 text-herval-preto"
                        : "border-black/15 text-black/60 hover:border-black/30",
                    ].join(" ")}
                  >
                    <Icone className="h-3.5 w-3.5" />
                    {opcao}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={
                enviando ||
                unidadesDoCliente.length === 0 ||
                impedimento !== null ||
                canal === ""
              }
              className={botaoPrincipal}
            >
              <CalendarPlus className="h-4 w-4" />
              {enviando ? "Marcando…" : "Marcar consulta"}
            </button>
            <Aviso estado={estado} />
          </div>
        </form>
      )}
    </section>
  );
}

function Escolha({
  rotulo: texto,
  obrigatorio = false,
  children,
}: {
  rotulo: string;
  obrigatorio?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className={estiloRotulo}>
        {texto}
        {!obrigatorio && (
          <span className="ml-1 font-medium normal-case text-black/35">
            opcional
          </span>
        )}
      </span>
      {children}
    </label>
  );
}
