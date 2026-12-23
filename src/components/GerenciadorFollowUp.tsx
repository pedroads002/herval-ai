"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Copy,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  ETAPAS_DE_FOLLOW_UP,
  type EtapaDeFollowUp,
  type MensagemFollowUp,
} from "@/data/followUp";
import type { DadosDoFollowUp } from "@/lib/dados/followUp";
import {
  cadastrarMensagemFollowUp,
  editarMensagemFollowUp,
  excluirMensagemFollowUp,
  moverMensagemFollowUp,
  personalizarFollowUp,
  voltarAoPadraoFollowUp,
} from "@/lib/acoes/followUp";
import {
  RESULTADO_INICIAL,
  type ResultadoDoCadastro,
} from "@/lib/acoes/resultadoDoCadastro";

const campoBase =
  "w-full rounded-controle border border-black/15 bg-herval-branco px-4 py-3 text-sm text-herval-preto outline-none transition-colors placeholder:text-black/35 focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20";

const botaoLinha =
  "inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3.5 py-2 text-xs font-bold text-black/70 transition-colors disabled:opacity-50";

const campoEspera =
  "w-20 rounded-controle border border-black/15 bg-herval-branco px-3 py-1.5 text-sm text-herval-preto outline-none focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20";

/**
 * Os textos de follow-up (régua de automação), lidos e gravados em
 * `follow_up_mensagens` — ver `lib/dados/followUp.ts` e `lib/acoes/followUp.ts`.
 *
 * O filtro escolhe de quem é o texto: o padrão (vale para todas as clínicas) ou
 * uma clínica ativa. Para uma clínica, cada etapa (F1 a F7) está em um de dois
 * estados, e é assim que o n8n também decide:
 *
 *   - "usando o padrão": a clínica não tem texto próprio ali, e o n8n manda o
 *     padrão. Aparece só para ler, com o botão "Personalizar este degrau".
 *   - "sequência própria": a clínica tem texto dela, e o n8n manda só o dela.
 *     Aí dá para editar, adicionar, mover e apagar, ou "Voltar ao padrão".
 *
 * Os dados vêm do servidor e a tela os relê (`router.refresh`) depois de cada
 * gravação, em vez de guardar uma cópia: trocar de clínica no filtro nunca
 * mostra o texto de outra.
 */
export default function GerenciadorFollowUp({
  dados,
}: {
  dados: DadosDoFollowUp;
}) {
  const router = useRouter();
  const [trocando, iniciarTroca] = useTransition();
  const [pendente, iniciarAcao] = useTransition();
  const [aviso, setAviso] = useState<ResultadoDoCadastro | null>(null);

  const clinicaId = dados.clinicaEscolhida;

  if (dados.falha) {
    return (
      <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
        <p className="text-sm font-bold text-herval-preto">
          Não deu para carregar os textos de follow-up.
        </p>
        <p className="mt-1 text-sm font-medium text-black/60">{dados.falha}</p>
      </div>
    );
  }

  function trocarClinica(valor: string) {
    setAviso(null);
    iniciarTroca(() => router.push(`/regua-automacao?clinica=${valor}`));
  }

  function personalizarTudo() {
    if (clinicaId === null) return;
    iniciarAcao(async () => {
      const resultado = await personalizarFollowUp(clinicaId, "todas");
      setAviso(resultado);
      if (resultado.ok) router.refresh();
    });
  }

  const todasProprias =
    dados.propria !== null &&
    ETAPAS_DE_FOLLOW_UP.every((e) => (dados.propria?.[e].length ?? 0) > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <label className="block min-w-64">
          <span className="text-[11px] font-bold uppercase tracking-wide text-black/45">
            Clínica
          </span>
          <select
            value={clinicaId === null ? "padrao" : String(clinicaId)}
            onChange={(e) => trocarClinica(e.target.value)}
            disabled={trocando}
            className={`mt-1.5 ${campoBase}`}
          >
            <option value="padrao">Padrão (todas as clínicas)</option>
            {dados.clinicas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>

        {clinicaId !== null && !todasProprias && (
          <button
            type="button"
            onClick={personalizarTudo}
            disabled={pendente}
            className={`${botaoLinha} hover:border-herval-verde hover:bg-herval-verde/10 hover:text-herval-preto`}
          >
            <Copy className="h-3.5 w-3.5" />
            Personalizar todos os degraus
          </button>
        )}
      </div>

      <p className="text-sm font-medium text-black/55">
        {clinicaId === null
          ? "Este é o texto padrão: vale para toda clínica que não tem sequência própria no degrau. Mudar aqui muda para todas elas."
          : "Cada degrau usa o padrão até você personalizar. Personalizado, a clínica recebe só o texto dela naquele degrau."}
      </p>

      {aviso && (
        <p
          role={aviso.ok ? "status" : "alert"}
          className={[
            "flex items-start gap-2 rounded-controle border px-4 py-3 text-xs font-bold",
            aviso.ok
              ? "border-herval-verde/40 bg-herval-verde/10 text-herval-preto"
              : "border-herval-vermelho/30 bg-herval-vermelho/5 text-herval-vermelho",
          ].join(" ")}
        >
          {!aviso.ok && <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />}
          <span className="min-w-0 break-words">{aviso.mensagem}</span>
        </p>
      )}

      {ETAPAS_DE_FOLLOW_UP.map((etapa) => (
        <EtapaCartao
          key={`${clinicaId ?? "padrao"}-${etapa}`}
          etapa={etapa}
          clinicaId={clinicaId}
          padrao={dados.padrao[etapa]}
          propria={dados.propria ? dados.propria[etapa] : null}
          aoAvisar={setAviso}
          aoMudar={() => router.refresh()}
        />
      ))}
    </div>
  );
}

function EtapaCartao({
  etapa,
  clinicaId,
  padrao,
  propria,
  aoAvisar,
  aoMudar,
}: {
  etapa: EtapaDeFollowUp;
  clinicaId: number | null;
  padrao: MensagemFollowUp[];
  /** Nulo quando o padrão está aberto no filtro. */
  propria: MensagemFollowUp[] | null;
  aoAvisar: (aviso: ResultadoDoCadastro | null) => void;
  aoMudar: () => void;
}) {
  const [pendente, iniciarTransicao] = useTransition();
  const [emEdicao, setEmEdicao] = useState<number | null>(null);
  const [edicaoTexto, setEdicaoTexto] = useState("");
  const [edicaoEspera, setEdicaoEspera] = useState("3");
  const [erroDaLinha, setErroDaLinha] = useState("");

  const [adicionando, setAdicionando] = useState(false);
  const [novoTexto, setNovoTexto] = useState("");
  const [novaEspera, setNovaEspera] = useState("3");
  const [erroDeAdicao, setErroDeAdicao] = useState("");

  const herdado = clinicaId !== null && (propria?.length ?? 0) === 0;
  const mensagens = herdado || propria === null ? padrao : propria;
  const editavel = !herdado;

  function iniciarEdicao(item: MensagemFollowUp) {
    setEmEdicao(item.id);
    setEdicaoTexto(item.texto);
    setEdicaoEspera(String(item.delaySegundos));
    setErroDaLinha("");
  }

  function cancelarEdicao() {
    setEmEdicao(null);
    setEdicaoTexto("");
    setErroDaLinha("");
  }

  function salvarEdicao(id: number) {
    if (!edicaoTexto.trim()) {
      setErroDaLinha("Preencha o texto da mensagem.");
      return;
    }
    const formData = new FormData();
    formData.set("id", String(id));
    formData.set("texto", edicaoTexto.trim());
    formData.set("delay_segundos", edicaoEspera);

    iniciarTransicao(async () => {
      const resultado = await editarMensagemFollowUp(RESULTADO_INICIAL, formData);
      if (!resultado.ok) {
        setErroDaLinha(resultado.mensagem);
        return;
      }
      cancelarEdicao();
      aoAvisar(null);
      aoMudar();
    });
  }

  function excluir(id: number) {
    if (!window.confirm("Excluir esta mensagem?")) return;
    iniciarTransicao(async () => {
      const formData = new FormData();
      formData.set("id", String(id));
      const resultado = await excluirMensagemFollowUp(RESULTADO_INICIAL, formData);
      if (!resultado.ok) {
        setErroDaLinha(resultado.mensagem);
        return;
      }
      if (emEdicao === id) cancelarEdicao();
      aoAvisar(null);
      aoMudar();
    });
  }

  function mover(id: number, direcao: "subir" | "descer") {
    iniciarTransicao(async () => {
      const resultado = await moverMensagemFollowUp(id, direcao);
      if (!resultado.ok) {
        setErroDaLinha(resultado.mensagem);
        return;
      }
      setErroDaLinha("");
      aoMudar();
    });
  }

  function adicionar() {
    if (!novoTexto.trim()) {
      setErroDeAdicao("Preencha o texto da mensagem.");
      return;
    }
    const formData = new FormData();
    formData.set("etapa", etapa);
    if (clinicaId !== null) formData.set("clinica", String(clinicaId));
    formData.set("texto", novoTexto.trim());
    formData.set("delay_segundos", novaEspera);

    iniciarTransicao(async () => {
      const resultado = await cadastrarMensagemFollowUp(RESULTADO_INICIAL, formData);
      if (!resultado.ok) {
        setErroDeAdicao(resultado.mensagem);
        return;
      }
      setNovoTexto("");
      setNovaEspera("3");
      setErroDeAdicao("");
      setAdicionando(false);
      aoAvisar(null);
      aoMudar();
    });
  }

  function personalizar() {
    if (clinicaId === null) return;
    iniciarTransicao(async () => {
      const resultado = await personalizarFollowUp(clinicaId, etapa);
      aoAvisar(resultado);
      if (resultado.ok) aoMudar();
    });
  }

  function voltarAoPadrao() {
    if (clinicaId === null) return;
    if (
      !window.confirm(
        `Voltar ${etapa} ao padrão? O texto próprio desta clínica nesse degrau será apagado.`,
      )
    ) {
      return;
    }
    iniciarTransicao(async () => {
      const resultado = await voltarAoPadraoFollowUp(clinicaId, etapa);
      aoAvisar(resultado);
      if (resultado.ok) aoMudar();
    });
  }

  return (
    <div className="overflow-hidden rounded-card border border-black/10 bg-herval-branco shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 bg-black/[0.03] px-6 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-sm font-extrabold tracking-tight text-herval-preto">
            Follow-Up · {etapa}
          </h2>
          {clinicaId !== null && (
            <span
              className={[
                "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                herdado
                  ? "border border-black/20 text-black/55"
                  : "bg-herval-verde/20 text-herval-preto",
              ].join(" ")}
            >
              {herdado ? "Usando o padrão" : "Sequência própria da clínica"}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-black/45">
            {mensagens.length} {mensagens.length === 1 ? "mensagem" : "mensagens"}
          </span>
          {clinicaId !== null && herdado && padrao.length > 0 && (
            <button
              type="button"
              onClick={personalizar}
              disabled={pendente}
              className={`${botaoLinha} hover:border-herval-verde hover:bg-herval-verde/10 hover:text-herval-preto`}
            >
              <Copy className="h-3.5 w-3.5" />
              Personalizar este degrau
            </button>
          )}
          {clinicaId !== null && !herdado && (
            <button
              type="button"
              onClick={voltarAoPadrao}
              disabled={pendente}
              className={`${botaoLinha} hover:border-herval-preto hover:bg-black/5 hover:text-herval-preto`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Voltar ao padrão
            </button>
          )}
        </div>
      </div>

      <div className="divide-y divide-black/[0.07]">
        {mensagens.length === 0 && !adicionando && (
          <p className="px-6 py-6 text-sm font-medium text-black/50">
            Nenhuma mensagem cadastrada nesta etapa.
          </p>
        )}

        {mensagens.map((item, indice) =>
          editavel && emEdicao === item.id ? (
            <div key={item.id} className="space-y-3 bg-herval-verde/[0.07] px-6 py-5">
              {item.tipo !== "texto" && (
                <p className="text-xs font-medium text-black/55">
                  Esta mensagem é um {item.tipo === "audio" ? "áudio" : "arquivo"}. O
                  arquivo não muda por aqui; o texto abaixo é o que fica
                  registrado na conversa.
                </p>
              )}
              <textarea
                rows={3}
                value={edicaoTexto}
                onChange={(e) => setEdicaoTexto(e.target.value)}
                className={campoBase}
              />
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-bold text-black/60">
                  <Clock className="h-3.5 w-3.5" />
                  Espera (segundos)
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={edicaoEspera}
                    onChange={(e) => setEdicaoEspera(e.target.value)}
                    className={campoEspera}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => salvarEdicao(item.id)}
                  disabled={pendente}
                  className="inline-flex items-center gap-1.5 rounded-full bg-herval-verde px-3.5 py-2 text-xs font-bold text-herval-preto transition-colors hover:bg-herval-verdeEscuro disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {pendente ? "Salvando…" : "Salvar"}
                </button>
                <button
                  type="button"
                  onClick={cancelarEdicao}
                  disabled={pendente}
                  className={`${botaoLinha} hover:border-herval-preto hover:bg-black/5 hover:text-herval-preto`}
                >
                  <X className="h-3.5 w-3.5" />
                  Cancelar
                </button>
              </div>
              {erroDaLinha && (
                <p className="flex items-center gap-1.5 text-xs font-bold text-herval-vermelho">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {erroDaLinha}
                </p>
              )}
            </div>
          ) : (
            <div key={item.id} className="flex items-start gap-4 px-6 py-5">
              <span className="mt-0.5 shrink-0 text-xs font-bold text-black/35">
                {indice + 1}
              </span>
              <div className="flex-1">
                {item.tipo !== "texto" && (
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-black/45">
                    <Volume2 className="h-3.5 w-3.5" />
                    {item.tipo === "audio" ? "Áudio" : "Imagem"} · arquivo já cadastrado
                  </p>
                )}
                <p className="whitespace-pre-line text-sm text-herval-preto">
                  {item.texto}
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-black/45">
                  <Clock className="h-3.5 w-3.5" />
                  Espera de {item.delaySegundos}s antes de enviar
                </p>
              </div>
              {editavel && (
                <div className="flex shrink-0 flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => mover(item.id, "subir")}
                    disabled={pendente || indice === 0}
                    aria-label="Subir"
                    className={`${botaoLinha} px-2.5 hover:border-herval-preto`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => mover(item.id, "descer")}
                    disabled={pendente || indice === mensagens.length - 1}
                    aria-label="Descer"
                    className={`${botaoLinha} px-2.5 hover:border-herval-preto`}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => iniciarEdicao(item)}
                    disabled={pendente}
                    className={`${botaoLinha} hover:border-herval-verde hover:bg-herval-verde/10 hover:text-herval-preto`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => excluir(item.id)}
                    disabled={pendente}
                    className={`${botaoLinha} hover:border-herval-preto hover:bg-herval-preto hover:text-herval-branco`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Excluir
                  </button>
                </div>
              )}
            </div>
          ),
        )}

        {erroDaLinha && emEdicao === null && (
          <p className="flex items-center gap-1.5 px-6 py-3 text-xs font-bold text-herval-vermelho">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {erroDaLinha}
          </p>
        )}

        {editavel && adicionando && (
          <div className="space-y-3 bg-herval-verde/[0.07] px-6 py-5">
            <textarea
              rows={3}
              value={novoTexto}
              onChange={(e) => setNovoTexto(e.target.value)}
              placeholder="Texto da nova mensagem"
              className={campoBase}
            />
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-bold text-black/60">
                <Clock className="h-3.5 w-3.5" />
                Espera (segundos)
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={novaEspera}
                  onChange={(e) => setNovaEspera(e.target.value)}
                  className={campoEspera}
                />
              </label>
              <button
                type="button"
                onClick={adicionar}
                disabled={pendente}
                className="inline-flex items-center gap-1.5 rounded-full bg-herval-verde px-3.5 py-2 text-xs font-bold text-herval-preto transition-colors hover:bg-herval-verdeEscuro disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {pendente ? "Adicionando…" : "Adicionar"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdicionando(false);
                  setErroDeAdicao("");
                  setNovoTexto("");
                }}
                disabled={pendente}
                className={`${botaoLinha} hover:border-herval-preto hover:bg-black/5 hover:text-herval-preto`}
              >
                <X className="h-3.5 w-3.5" />
                Cancelar
              </button>
            </div>
            {erroDeAdicao && (
              <p className="flex items-center gap-1.5 text-xs font-bold text-herval-vermelho">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {erroDeAdicao}
              </p>
            )}
          </div>
        )}
      </div>

      {editavel && !adicionando && (
        <div className="border-t border-black/10 px-6 py-4">
          <button
            type="button"
            onClick={() => setAdicionando(true)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-black/50 transition-colors hover:text-herval-preto"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar mensagem a esta etapa
          </button>
        </div>
      )}
    </div>
  );
}
