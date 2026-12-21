"use client";

import { useActionState, useEffect, useState } from "react";
import {
  ArrowRight,
  Calendar,
  CalendarPlus,
  MessageCircle,
  Phone,
} from "lucide-react";
import type { Ligacao } from "@/data/ligacoes";
import { tentativasPorCanal } from "@/data/ligacoes";
import type { MudancaDeEtapa } from "@/data/historicoEtapas";
import { rotuloDaEtapa } from "@/data/etapasVisuais";
import { conveniosQueCobrem, type Clinica } from "@/data/clinicas";
import { especialidadePorId } from "@/data/especialidades";
import { diasAteAData, inicioDoDia, somarDias } from "@/data/agenda";
import { formatarDuracao } from "@/lib/formato";
import { tempoRelativo } from "@/lib/tempo";
import { marcarConsulta } from "@/lib/acoes/agenda";
import AcoesDaConsulta from "@/components/AcoesDaConsulta";
import {
  canaisDeFechamento,
  type CanalDeFechamento,
} from "@/lib/acoes/consultaDoFormulario";
import { RESULTADO_INICIAL } from "@/lib/acoes/resultadoDoCadastro";
import { Aviso, useQuandoDerCerto } from "@/components/cadastro/comuns";
import type {
  ProfissionalCadastrado,
  UnidadeDoCadastro,
} from "@/lib/dados/profissionais";
import type { Consulta, Remarcacao } from "@/lib/dados/agenda";
import type { EspecialidadeDaClinica } from "@/lib/dados/atendimento";

export const abasDoAtendimento = [
  "Agenda",
  "Ligações",
  "Clínica",
  "Log",
] as const;
export type AbaDoAtendimento = (typeof abasDoAtendimento)[number];

const rotulo = "text-[11px] font-bold uppercase tracking-wide text-black/45";
const campo =
  "w-full rounded-controle border border-black/15 bg-herval-branco px-3 py-2 text-sm text-herval-preto outline-none transition-colors focus:border-herval-verde focus:ring-2 focus:ring-herval-verde/25";

/**
 * O campo de calendário do navegador fala "2026-09-04". Estas duas funções
 * traduzem para Date e de volta, e existem por um motivo estreito: montar a
 * data à mão, e não com `new Date(texto)`, que leria o texto como UTC e em
 * Brasília cairia no dia anterior.
 *
 * O que é guardado continua sendo a distância em dias, como no resto da base.
 * O calendário é só a forma de digitar.
 */
function textoDaData(data: Date) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${dia}`;
}

function dataDoTexto(texto: string) {
  const [ano, mes, dia] = texto.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
}

const dataPorExtenso = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "America/Sao_Paulo",
});

export function AbaAgenda({
  leadId,
  leadNome,
  unidades,
  equipe,
  procedimentos,
  consultas,
  remarcacoes = [],
  ehAdmin = false,
  aberto,
  aoAlternar,
}: {
  leadId: number;
  leadNome: string;
  unidades: UnidadeDoCadastro[];
  equipe: ProfissionalCadastrado[];
  procedimentos: EspecialidadeDaClinica[];
  consultas: Consulta[];
  remarcacoes?: Remarcacao[];
  /** Só o acesso ADM (equipe Herval) escolhe quem fechou: IA ou CRC. */
  ehAdmin?: boolean;
  /** Controlado de fora: converter uma ligação já abre o formulário. */
  aberto: boolean;
  aoAlternar: (aberto: boolean) => void;
}) {
  const procedimentoPorId = new Map(procedimentos.map((p) => [p.id, p]));

  /*
    O botão de agendar vem primeiro, logo abaixo das abas — é a ação mais
    usada aqui. A consulta marcada (ou o aviso de que ainda não há uma) vem
    em seguida. Sem `min-h-full` nem `mt-auto`: não há mais nada "no rodapé"
    do cartão para empurrar, então o bloco só ocupa a altura do que tem.
  */
  return (
    <div className="flex flex-col gap-4">
      <div>
        {aberto ? (
          <FormularioDeConsulta
            leadId={leadId}
            leadNome={leadNome}
            unidades={unidades}
            equipe={equipe}
            procedimentos={procedimentos}
            modalidadeAtual={
              consultas.find((c) => c.status === "Agendada")?.modalidade ??
              "Presencial"
            }
            ehAdmin={ehAdmin}
            aoMarcado={() => aoAlternar(false)}
            aoCancelar={() => aoAlternar(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => aoAlternar(true)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-herval-verde px-4 py-2.5 text-sm font-extrabold text-herval-preto transition-colors hover:bg-herval-verdeEscuro"
          >
            <CalendarPlus className="h-4 w-4" />
            Agendar consulta
          </button>
        )}
      </div>

      {consultas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-controle border border-dashed border-black/15 py-8 text-center">
          <Calendar className="h-6 w-6 text-black/25" />
          <p className="text-sm font-medium text-black/55">
            Nenhum agendamento
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {consultas.map((consulta) => (
            <li
              key={consulta.id}
              className="rounded-controle border border-black/10 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-herval-preto">
                  {procedimentoPorId.get(consulta.especialidadeId ?? -1)
                    ?.nome ?? "Procedimento não informado"}
                </span>
                <span className="rounded-full border border-black/20 px-2 py-0.5 text-[11px] font-bold text-black/60">
                  {consulta.status}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-black/60">
                {dataPorExtenso.format(dataDoTexto(consulta.dia))}
                {consulta.hora ? ` · ${consulta.hora}` : " · sem horário"}
              </p>
              {consulta.canalFechamento && (
                <p className="mt-0.5 text-[11px] font-medium text-black/45">
                  Fechado por {consulta.canalFechamento}
                </p>
              )}
              {consulta.modalidade === "Online" && (
                <p className="mt-0.5 text-[11px] font-bold text-black/70">
                  Consulta ON-LINE
                </p>
              )}
              {consulta.paga && (
                <p className="mt-0.5 text-[11px] font-bold text-herval-verde">
                  Avaliação paga
                </p>
              )}
              <HistoricoDeRemarcacao
                remarcacoes={remarcacoes.filter(
                  (r) => r.consultaId === consulta.id,
                )}
                equipe={equipe}
              />
              {consulta.observacao && (
                <p className="mt-2 rounded bg-black/[0.04] px-2.5 py-1.5 text-xs text-black/70">
                  {consulta.observacao}
                </p>
              )}
              {consulta.status === "Agendada" && (
                <AcoesDaConsulta
                  key={`${consulta.id}-${consulta.dia}-${consulta.hora}`}
                  consultaId={consulta.id}
                  dia={consulta.dia}
                  hora={consulta.hora}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const diaCurto = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
});

const quandoRemarcou = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function horarioDaRemarcacao(dia: string | null, hora: string | null) {
  if (!dia) return "sem data";
  const texto = diaCurto.format(dataDoTexto(dia));
  return hora ? `${texto} às ${hora}` : texto;
}

/** Os horários por onde a consulta já passou, do mais recente para o mais antigo. */
function HistoricoDeRemarcacao({
  remarcacoes,
  equipe,
}: {
  remarcacoes: Remarcacao[];
  equipe: ProfissionalCadastrado[];
}) {
  if (remarcacoes.length === 0) return null;

  const nomeDoProfissional = (id: number | null) =>
    equipe.find((p) => p.id === id)?.nome ?? null;

  return (
    <div className="mt-2 border-t border-black/10 pt-2">
      <p className="text-[11px] font-bold uppercase tracking-wide text-black/45">
        Remarcações ({remarcacoes.length})
      </p>
      <ul className="mt-1 space-y-1">
        {remarcacoes.map((r) => {
          const mudouProfissional =
            r.profissionalAnteriorId !== r.profissionalNovoId;
          return (
            <li key={r.id} className="text-xs text-black/70">
              {horarioDaRemarcacao(r.diaAnterior, r.horaAnterior)} →{" "}
              <span className="font-semibold">
                {horarioDaRemarcacao(r.diaNovo, r.horaNova)}
              </span>
              {mudouProfissional &&
                nomeDoProfissional(r.profissionalNovoId) &&
                ` · com ${nomeDoProfissional(r.profissionalNovoId)}`}
              <span className="text-black/45">
                {" "}
                · {r.origem === "IA" ? "Helô" : "equipe"},{" "}
                {quandoRemarcou.format(new Date(r.em))}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Os mesmos campos da Agenda, e a mesma ação de servidor (`marcarConsulta`) —
 * só muda de onde se marca. Já existe consulta em aberto para este lead? Ela
 * é remarcada, não duplicada: é a mesma regra de lá.
 *
 * Procedimento, profissional, dia e horário são obrigatórios; observação não.
 * O horário final não é campo: sai da duração do procedimento, e dois campos
 * que precisam concordar é como divergência começa.
 */
function FormularioDeConsulta({
  leadId,
  leadNome,
  unidades,
  equipe,
  procedimentos,
  modalidadeAtual,
  ehAdmin,
  aoMarcado,
  aoCancelar,
}: {
  leadId: number;
  leadNome: string;
  unidades: UnidadeDoCadastro[];
  equipe: ProfissionalCadastrado[];
  procedimentos: EspecialidadeDaClinica[];
  /** Modalidade da consulta em aberto do lead; é o ponto de partida ao remarcar. */
  modalidadeAtual: "Presencial" | "Online";
  ehAdmin: boolean;
  aoMarcado: () => void;
  aoCancelar: () => void;
}) {
  const [estado, executar, enviando] = useActionState(
    marcarConsulta,
    RESULTADO_INICIAL,
  );
  useQuandoDerCerto(estado, aoMarcado);

  const [nomeLead, setNomeLead] = useState(leadNome);
  const [unidadeId, setUnidadeId] = useState<number | "">(
    unidades[0]?.id ?? "",
  );
  const [procedimentoId, setProcedimentoId] = useState<number | "">("");
  const [profissionalId, setProfissionalId] = useState<number | "">("");
  const [hora, setHora] = useState("");
  const [observacao, setObservacao] = useState("");
  const [canal, setCanal] = useState<CanalDeFechamento | "">("");
  const [modalidade, setModalidade] = useState<"Presencial" | "Online">(
    modalidadeAtual,
  );
  const [quemFechou, setQuemFechou] = useState<"IA" | "CRC" | "">("");

  /**
   * A data de hoje só é lida depois que a tela monta, para o servidor e o
   * navegador nunca renderizarem dias diferentes. É o mesmo cuidado que a
   * Agenda já tomava.
   */
  const [hoje, setHoje] = useState<Date | null>(null);
  const [data, setData] = useState("");

  useEffect(() => {
    const agora = inicioDoDia(new Date());
    setHoje(agora);
    setData(textoDaData(somarDias(agora, 1)));
  }, []);

  const unidadeEscolhida =
    unidades.find((u) => u.id === unidadeId) ?? unidades[0];

  /** Quem atende naquele lugar — a mesma regra da Agenda. */
  const naUnidade = unidadeEscolhida
    ? equipe.filter((p) => p.unidades.some((u) => u.id === unidadeEscolhida.id))
    : [];

  /** O que dá para marcar ali é o que a equipe daquele lugar realiza. */
  const idsQueAEquipeRealiza = new Set(
    naUnidade.flatMap((p) => p.especialidades.map((e) => e.id)),
  );
  const oferecidos = procedimentos.filter((p) =>
    idsQueAEquipeRealiza.has(p.id),
  );
  const procedimentoEscolhido =
    oferecidos.find((p) => p.id === procedimentoId) ?? oferecidos[0];

  /** Só quem realiza o procedimento escolhido, naquele lugar. */
  const habilitados = procedimentoEscolhido
    ? naUnidade.filter((p) =>
        p.especialidades.some((e) => e.id === procedimentoEscolhido.id),
      )
    : naUnidade;
  const profissionalEscolhido =
    habilitados.find((p) => p.id === profissionalId) ?? habilitados[0];

  const podeMarcar = unidades.length > 0 && oferecidos.length > 0;

  const diaEscolhido = data === "" ? null : dataDoTexto(data);
  const diasDaConsulta =
    diaEscolhido && hoje ? diasAteAData(diaEscolhido, hoje) : null;
  const dataNoPassado = diasDaConsulta !== null && diasDaConsulta > 0;

  if (!podeMarcar) {
    return (
      <p className="rounded-controle bg-black/[0.04] p-3 text-xs font-medium text-black/60">
        {unidades.length === 0
          ? "Este lead não tem unidade definida. Ajuste o cadastro da clínica antes de marcar."
          : "Nenhum procedimento desta clínica tem profissional disponível. Ajuste a equipe antes de marcar."}
      </p>
    );
  }

  return (
    <form
      action={executar}
      className="space-y-3 rounded-controle border border-black/10 bg-black/[0.02] p-3"
    >
      <input type="hidden" name="lead" value={leadId} />
      {unidadeEscolhida && (
        <input type="hidden" name="unidade" value={unidadeEscolhida.id} />
      )}

      <div>
        <label className={rotulo}>Nome do lead</label>
        <input
          type="text"
          name="nome_lead"
          value={nomeLead}
          onChange={(e) => setNomeLead(e.target.value)}
          className={`mt-1 ${campo}`}
        />
        <p className="mt-1 text-[11px] font-medium text-black/45">
          Esse nome será salvo no lead antes de concluir o agendamento.
        </p>
      </div>

      {unidades.length > 1 && (
        <div>
          <label className={rotulo}>Unidade</label>
          <select
            value={unidadeEscolhida?.id ?? ""}
            onChange={(e) => {
              setUnidadeId(Number(e.target.value));
              setProfissionalId("");
            }}
            className={`mt-1 ${campo}`}
          >
            {unidades.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className={rotulo}>Procedimento</label>
        <select
          name="procedimento"
          value={procedimentoEscolhido?.id ?? ""}
          onChange={(e) => {
            setProcedimentoId(Number(e.target.value));
            setProfissionalId("");
          }}
          className={`mt-1 ${campo}`}
        >
          {oferecidos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={rotulo}>Profissional</label>
        <select
          name="profissional"
          value={profissionalEscolhido?.id ?? ""}
          onChange={(e) => setProfissionalId(Number(e.target.value))}
          className={`mt-1 ${campo}`}
        >
          {habilitados.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={rotulo}>Data</label>
          <input
            type="date"
            name="dia"
            value={data}
            min={hoje ? textoDaData(hoje) : undefined}
            onChange={(e) => setData(e.target.value)}
            className={`mt-1 ${campo}`}
          />
        </div>
        <div>
          <label className={rotulo}>Horário</label>
          <input
            type="time"
            name="hora"
            value={hora}
            onChange={(e) => setHora(e.target.value)}
            className={`mt-1 ${campo}`}
          />
        </div>
      </div>

      {diaEscolhido && (
        <p className="text-[11px] font-medium text-black/50">
          {dataPorExtenso.format(diaEscolhido)}
        </p>
      )}

      {procedimentoEscolhido && (
        <p className="text-[11px] font-medium text-black/50">
          A consulta leva{" "}
          {formatarDuracao(procedimentoEscolhido.duracaoMinutos)} — o horário
          de término sai daí, não é digitado.
        </p>
      )}

      {dataNoPassado && (
        <p className="text-[11px] font-bold text-herval-vermelho">
          Essa data já passou. Escolha hoje ou um dia à frente.
        </p>
      )}

      <div>
        <label className={rotulo}>Observações (opcional)</label>
        <textarea
          name="observacao"
          rows={2}
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
          placeholder="O que a clínica precisa saber antes da consulta"
          className={`mt-1 ${campo}`}
        />
      </div>

      {unidadeEscolhida?.aceitaOnline && (
        <div>
          <label className={rotulo}>Modalidade</label>
          <select
            name="modalidade"
            value={modalidade}
            onChange={(e) =>
              setModalidade(e.target.value === "Online" ? "Online" : "Presencial")
            }
            className={`mt-1 ${campo}`}
          >
            <option value="Presencial">Presencial</option>
            <option value="Online">ON-LINE</option>
          </select>
        </div>
      )}

      <label className="flex items-center gap-2 text-xs font-bold text-black/70">
        <input type="checkbox" name="pago" value="sim" className="h-4 w-4" />
        Avaliação já paga (ex.: Pix)
      </label>

      <div>
        <label className={rotulo}>Como fechou o agendamento?</label>
        <input type="hidden" name="canal" value={canal} />
        <div className="mt-1 grid grid-cols-2 gap-2">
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

      {ehAdmin && (
        <div>
          <label className={rotulo}>Quem fechou o agendamento?</label>
          <input type="hidden" name="tela" value="atendimento" />
          <input type="hidden" name="fechado_por" value={quemFechou} />
          <div className="mt-1 grid grid-cols-2 gap-2">
            {(["IA", "CRC"] as const).map((opcao) => {
              const ativo = quemFechou === opcao;
              return (
                <button
                  key={opcao}
                  type="button"
                  onClick={() => setQuemFechou(opcao)}
                  aria-pressed={ativo}
                  className={[
                    "inline-flex items-center justify-center gap-1.5 rounded-controle border px-3 py-2 text-xs font-bold transition-colors",
                    ativo
                      ? "border-herval-verde bg-herval-verde/15 text-herval-preto"
                      : "border-black/15 text-black/60 hover:border-black/30",
                  ].join(" ")}
                >
                  {opcao}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="submit"
          disabled={
            enviando ||
            dataNoPassado ||
            data === "" ||
            hora === "" ||
            canal === "" ||
            (ehAdmin && quemFechou === "") ||
            !profissionalEscolhido
          }
          className="rounded-full bg-herval-verde px-4 py-2 text-sm font-extrabold text-herval-preto transition-colors hover:bg-herval-verdeEscuro disabled:cursor-not-allowed disabled:bg-black/10 disabled:text-black/35"
        >
          {enviando ? "Agendando…" : "Agendar"}
        </button>
        <button
          type="button"
          onClick={aoCancelar}
          className="rounded-full border border-black/15 px-4 py-2 text-sm font-bold text-black/60 transition-colors hover:text-herval-preto"
        >
          Cancelar
        </button>
        <Aviso estado={estado} />
      </div>
    </form>
  );
}

export function AbaLigacoes({ ligacoes }: { ligacoes: Ligacao[] }) {
  if (ligacoes.length === 0) {
    return (
      <p className="text-sm font-medium text-black/55">
        Ninguém ligou para este lead ainda.
      </p>
    );
  }

  const porCanal = tentativasPorCanal(ligacoes, ligacoes[0].leadId);

  return (
    <div className="space-y-4">
      <p className="text-xs font-medium text-black/60">
        <span className="font-extrabold text-herval-preto">
          {ligacoes.length}
        </span>{" "}
        {ligacoes.length === 1 ? "tentativa" : "tentativas"} ·{" "}
        {porCanal.discador} no discador, {porCanal.whatsapp} por WhatsApp.
      </p>

      <ol className="space-y-2">
        {ligacoes.map((ligacao) => {
          const atendida = ligacao.desfecho === "atendida";
          return (
            <li
              key={ligacao.id}
              className="flex items-center justify-between gap-3 rounded-controle border border-black/10 px-3 py-2"
            >
              <div>
                <span className="text-sm font-bold text-herval-preto">
                  {ligacao.tentativa}ª ·{" "}
                  {ligacao.canal === "discador" ? "Discador" : "WhatsApp"}
                </span>
                <span className="mt-0.5 block text-xs font-medium text-black/50">
                  {tempoRelativo(ligacao.minutosAtras)}
                </span>
              </div>
              <span
                className={[
                  "rounded-full px-2.5 py-1 text-[11px] font-bold",
                  atendida
                    ? "bg-herval-verde text-herval-preto"
                    : "border border-black/20 text-black/55",
                ].join(" ")}
              >
                {ligacao.desfecho}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function AbaClinica({ clinica }: { clinica: Clinica | undefined }) {
  if (!clinica) {
    return (
      <p className="text-sm font-medium text-black/55">
        A clínica deste lead não está mais no cadastro.
      </p>
    );
  }

  return (
    <div className="space-y-5 text-sm">
      <div>
        <p className={rotulo}>{clinica.nome}</p>
        <p className="mt-1 text-xs font-medium text-black/60">
          {clinica.cidade} ·{" "}
          {clinica.unidades === 0
            ? "sem unidade própria"
            : clinica.unidades === 1
              ? "1 unidade"
              : `${clinica.unidades} unidades`}
        </p>
        <p className="mt-1 text-xs text-black/60">{clinica.endereco}</p>
        <p className="text-xs text-black/60">{clinica.horarioFuncionamento}</p>
      </div>

      <Bloco titulo="Estratégia e diferenciais">
        <p className="text-xs leading-relaxed text-black/70">
          {clinica.historia}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-black/70">
          {clinica.diferenciais}
        </p>
      </Bloco>

      <Bloco titulo="Comercial e condições">
        <p className="text-xs text-black/70">
          Em até {clinica.parcelasMaximas}x
        </p>
        <p className="mt-1 text-xs text-black/70">
          {clinica.formasPagamento.join(", ")}
        </p>
        <p className="mt-2 text-xs text-black/70">
          {clinica.convenios.length === 0
            ? "Sem convênio: a clínica não aceita nenhum."
            : clinica.convenios
                .map(
                  (c) =>
                    `${c.nome} (${
                      c.especialidadeIds.length === 0
                        ? "nada coberto"
                        : c.especialidadeIds
                            .map((id) => especialidadePorId(id)?.nome)
                            .join(", ")
                    })`,
                )
                .join(" · ")}
        </p>
      </Bloco>

      <Bloco titulo="Público-alvo">
        <p className="text-xs text-black/70">
          Classe {clinica.classes.join("/")} · de {clinica.faixaEtaria.de} a{" "}
          {clinica.faixaEtaria.ate} anos
        </p>
        <ul className="mt-1.5 space-y-1">
          {clinica.principaisDores.map((dor) => (
            <li key={dor} className="text-xs text-black/70">
              · {dor}
            </li>
          ))}
        </ul>
      </Bloco>

      <Bloco titulo="Procedimentos">
        <ul className="space-y-1.5">
          {clinica.procedimentos.map((procedimento) => {
            const foco =
              procedimento.especialidadeId === clinica.tratamentoFocoId;
            const cobertura = conveniosQueCobrem(
              clinica,
              procedimento.especialidadeId,
            );
            return (
              <li
                key={procedimento.especialidadeId}
                className="text-xs text-black/70"
              >
                <span className="font-bold text-herval-preto">
                  {especialidadePorId(procedimento.especialidadeId)?.nome}
                </span>
                {foco && (
                  <span className="ml-1.5 rounded-full bg-herval-verde/15 px-2 py-0.5 text-[10px] font-bold text-herval-preto">
                    carro-chefe
                  </span>
                )}
                {cobertura.length > 0 &&
                  ` · coberto por ${cobertura.map((c) => c.nome).join(", ")}`}
              </li>
            );
          })}
        </ul>
      </Bloco>
    </div>
  );
}

export function AbaLog({ mudancas }: { mudancas: MudancaDeEtapa[] }) {
  if (mudancas.length === 0) {
    return (
      <p className="text-sm font-medium text-black/55">
        Sem movimentação registrada para este lead.
      </p>
    );
  }

  return (
    <ol className="space-y-3 border-l-2 border-black/10 pl-4">
      {mudancas.map((mudanca) => (
        <li key={mudanca.id}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-herval-preto">
              {tempoRelativo(mudanca.minutosAtras)}
            </span>
            <span className="rounded-full border border-black/20 px-2 py-0.5 text-[10px] font-bold text-black/55">
              {mudanca.agente.nome ?? mudanca.agente.tipo}
            </span>
          </div>
          <p className="mt-1 text-xs text-black/70">
            {mudanca.etapaAnterior === null ? (
              <>Entrou na base em {rotuloDaEtapa(mudanca.etapaNova)}</>
            ) : (
              <>
                {rotuloDaEtapa(mudanca.etapaAnterior)}{" "}
                <ArrowRight className="inline h-3 w-3 text-black/35" />{" "}
                <span className="font-bold text-herval-preto">
                  {rotuloDaEtapa(mudanca.etapaNova)}
                </span>
              </>
            )}
          </p>
        </li>
      ))}
    </ol>
  );
}

function Bloco({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className={rotulo}>{titulo}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
