"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Clock,
  FileAudio,
  FileVideo,
  Image as ImageIcon,
  LayoutTemplate,
  MessageSquare,
  Send,
  X,
} from "lucide-react";
import { listarModelosDoLead } from "@/lib/acoes/modelos";
import {
  aplicarVariaveis,
  type ModeloDoChat,
  type ModelosDoLead,
} from "@/lib/modelosDoChat";
import { NOME_DO_FORMATO, type FormatoDeMensagem } from "@/data/templates";

/**
 * O botão "Modelos" do chat: a pessoa escolhe um template ativo da clínica do
 * lead, vê a prévia (com o nome e a consulta do lead já no lugar das variáveis)
 * e envia. Quem envia de verdade é `/api/crc/enviar-template`, que confere tudo
 * de novo no servidor: esta lista só orienta a tela.
 */

const icone: Record<FormatoDeMensagem, typeof MessageSquare> = {
  texto: MessageSquare,
  audio: FileAudio,
  imagem: ImageIcon,
  video: FileVideo,
};

export default function ModelosDoChat({
  leadId,
  desabilitado,
  aoEnviar,
  aoFalhar,
}: {
  leadId: number;
  desabilitado: boolean;
  /** Chamado quando o envio foi aceito. As mensagens chegam na conversa em seguida. */
  aoEnviar: (aviso: string) => void;
  aoFalhar: (aviso: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [dados, setDados] = useState<ModelosDoLead | null>(null);
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  const caixaRef = useRef<HTMLDivElement>(null);

  // Fecha ao clicar fora ou apertar Esc.
  useEffect(() => {
    if (!aberto) return;
    function fora(e: MouseEvent) {
      if (caixaRef.current && !caixaRef.current.contains(e.target as Node)) {
        setAberto(false);
      }
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  async function abrir() {
    if (aberto) {
      setAberto(false);
      return;
    }
    setAberto(true);
    setEscolhido(null);
    setCarregando(true);
    try {
      setDados(await listarModelosDoLead(leadId));
    } catch {
      setDados({
        modelos: [],
        primeiroNome: "",
        consulta: null,
        falha: "Não deu para carregar os modelos. Tente de novo.",
      });
    } finally {
      setCarregando(false);
    }
  }

  async function enviar(modelo: ModeloDoChat) {
    setEnviando(true);
    try {
      const resposta = await fetch("/api/crc/enviar-template", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ leadId, templateId: modelo.id }),
      });
      const resultado = (await resposta.json().catch(() => null)) as {
        enviada?: boolean;
        motivo?: string;
        mensagens?: number;
      } | null;

      if (!resultado?.enviada) {
        aoFalhar(resultado?.motivo ?? "O modelo não foi enviado.");
        return;
      }
      setAberto(false);
      setEscolhido(null);
      aoEnviar(
        `Modelo "${modelo.nome}" enviado (${modelo.mensagens.length} ${
          modelo.mensagens.length === 1 ? "mensagem" : "mensagens"
        }). Elas aparecem na conversa conforme saem.`,
      );
    } catch {
      aoFalhar(
        "Não deu para falar com o servidor. Confira no WhatsApp antes de reenviar.",
      );
    } finally {
      setEnviando(false);
    }
  }

  // Agrupa por categoria, na ordem em que a leitura já devolveu.
  const grupos: { categoria: string; modelos: ModeloDoChat[] }[] = [];
  for (const modelo of dados?.modelos ?? []) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.categoria === modelo.categoria) ultimo.modelos.push(modelo);
    else grupos.push({ categoria: modelo.categoria, modelos: [modelo] });
  }

  return (
    <div ref={caixaRef} className="relative shrink-0">
      <button
        type="button"
        onClick={abrir}
        disabled={desabilitado || enviando}
        aria-expanded={aberto}
        title="Enviar um modelo de mensagem"
        aria-label="Modelos de mensagem"
        className="inline-flex h-11 w-11 items-center justify-center rounded-controle border border-black/15 text-black/50 transition-colors hover:border-herval-verde hover:text-herval-preto disabled:cursor-not-allowed disabled:opacity-40"
      >
        <LayoutTemplate className="h-4 w-4" />
      </button>

      {aberto && (
        <div className="absolute bottom-full left-0 z-30 mb-2 w-[min(26rem,85vw)] rounded-controle border border-black/10 bg-herval-branco p-3 shadow-card">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wide text-black/50">
              Modelos desta clínica
            </p>
            <button
              type="button"
              onClick={() => setAberto(false)}
              aria-label="Fechar"
              className="rounded-full p-0.5 text-black/40 transition-colors hover:bg-black/10 hover:text-herval-preto"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
            {carregando && (
              <p className="px-1 py-4 text-xs font-medium text-black/50">
                Carregando…
              </p>
            )}

            {!carregando && dados?.falha && (
              <p className="flex items-start gap-1.5 rounded-controle bg-herval-vermelho/5 px-3 py-2 text-xs font-bold text-herval-vermelho">
                <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />
                {dados.falha}
              </p>
            )}

            {!carregando && dados && !dados.falha && grupos.length === 0 && (
              <p className="px-1 py-4 text-xs font-medium text-black/50">
                Nenhum modelo ativo para esta clínica. A Herval cria e ativa os
                modelos na tela de Templates do WhatsApp.
              </p>
            )}

            {!carregando &&
              dados &&
              grupos.map((grupo) => (
                <div key={grupo.categoria}>
                  <p className="px-1 pb-1 text-[11px] font-bold uppercase tracking-wide text-black/40">
                    {grupo.categoria}
                  </p>
                  <ul className="space-y-1">
                    {grupo.modelos.map((modelo) => {
                      const aberto = escolhido === modelo.id;
                      const semConsulta =
                        modelo.usaDataEHorario && dados.consulta === null;
                      return (
                        <li
                          key={modelo.id}
                          className="rounded-controle border border-black/10"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setEscolhido(aberto ? null : modelo.id)
                            }
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
                          >
                            <span className="text-sm font-bold text-herval-preto">
                              {modelo.nome}
                            </span>
                            <span className="shrink-0 text-[11px] font-medium text-black/45">
                              {modelo.mensagens.length}{" "}
                              {modelo.mensagens.length === 1
                                ? "mensagem"
                                : "mensagens"}
                            </span>
                          </button>

                          {aberto && (
                            <div className="space-y-2 border-t border-black/[0.07] bg-black/[0.02] px-3 py-3">
                              {modelo.mensagens.map((m, i) => {
                                const Icone = icone[m.formato];
                                return (
                                  <div
                                    key={i}
                                    className="flex items-start gap-2 text-xs text-black/75"
                                  >
                                    <Icone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-black/40" />
                                    <div className="min-w-0">
                                      {m.formato !== "texto" && (
                                        <span className="font-bold">
                                          {NOME_DO_FORMATO[m.formato]}
                                          {m.texto ? " · " : ""}
                                        </span>
                                      )}
                                      {m.texto && (
                                        <span className="whitespace-pre-wrap break-words">
                                          {aplicarVariaveis(
                                            m.texto,
                                            dados.primeiroNome,
                                            dados.consulta ??
                                              "{data_e_horario}",
                                          )}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}

                              <p className="flex items-center gap-1 text-[11px] font-medium text-black/40">
                                <Clock className="h-3 w-3" />
                                As esperas entre as mensagens são encurtadas no
                                envio pelo chat (no máximo 30 segundos).
                              </p>

                              {semConsulta && (
                                <p className="flex items-start gap-1.5 text-[11px] font-bold text-herval-vermelho">
                                  <AlertCircle className="mt-px h-3 w-3 shrink-0" />
                                  Este modelo usa a data da consulta, e este
                                  lead não tem consulta marcada.
                                </p>
                              )}

                              <button
                                type="button"
                                onClick={() => enviar(modelo)}
                                disabled={enviando || semConsulta}
                                className="inline-flex items-center gap-1.5 rounded-full bg-herval-verde px-4 py-2 text-xs font-extrabold text-herval-preto transition-colors hover:bg-herval-verdeEscuro disabled:cursor-not-allowed disabled:bg-black/10 disabled:text-black/35"
                              >
                                <Send className="h-3.5 w-3.5" />
                                {enviando ? "Enviando…" : "Enviar modelo"}
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
