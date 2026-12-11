"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  Unplug,
} from "lucide-react";
import { Cartao, botaoPrincipal, botaoPerigo, botaoSecundario } from "@/components/cadastro/comuns";

type Status =
  | "desconectado"
  | "preparando"
  | "aguardando_qr"
  | "qr_expirado"
  | "conectando"
  | "conectado"
  | "erro";

type EstadoDoStatus = {
  status: Status;
  numeroConectado: string | null;
  qrCodeBase64: string | null;
  qrExpiraEm: string | null;
  conectadoEm: string | null;
  erroMensagem: string | null;
};

const INTERVALO_DE_POLLING_MS = 3_500;

/** Status em que vale a pena continuar perguntando ao servidor sem parar. */
function precisaContinuarPerguntando(status: Status) {
  return (
    status === "preparando" ||
    status === "aguardando_qr" ||
    status === "qr_expirado" ||
    status === "conectando"
  );
}

export default function IntegracaoWhatsapp({
  inicial,
}: {
  inicial: EstadoDoStatus;
}) {
  const [estado, setEstado] = useState<EstadoDoStatus>(inicial);
  const [acaoEmCurso, setAcaoEmCurso] = useState<
    "conectar" | "reconectar" | "desconectar" | null
  >(null);
  const [erroDeAcao, setErroDeAcao] = useState<string | null>(null);
  const emPolling = useRef(false);

  const perguntarStatus = useCallback(async () => {
    const resposta = await fetch("/api/integracao/whatsapp/status").catch(
      () => null,
    );
    const corpo = await resposta?.json().catch(() => null);
    if (!resposta?.ok || !corpo?.ok) return;

    setEstado({
      status: corpo.status,
      numeroConectado: corpo.numeroConectado,
      qrCodeBase64: corpo.qrCodeBase64,
      qrExpiraEm: corpo.qrExpiraEm,
      conectadoEm: corpo.conectadoEm,
      erroMensagem: corpo.erroMensagem,
    });
  }, []);

  // Polling leve enquanto o status estiver "em andamento" — para sozinho ao
  // chegar em conectado/erro/desconectado, e também quando a aba está
  // escondida (mesmo motivo de `AtualizacaoAutomatica`).
  useEffect(() => {
    if (!precisaContinuarPerguntando(estado.status)) return;

    emPolling.current = true;
    const intervalo = setInterval(() => {
      if (document.hidden) return;
      perguntarStatus();
    }, INTERVALO_DE_POLLING_MS);

    return () => {
      emPolling.current = false;
      clearInterval(intervalo);
    };
  }, [estado.status, perguntarStatus]);

  async function executar(acao: "conectar" | "reconectar" | "desconectar") {
    setAcaoEmCurso(acao);
    setErroDeAcao(null);

    const resposta = await fetch("/api/integracao/whatsapp/acao", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ acao }),
    }).catch(() => null);

    const corpo = await resposta?.json().catch(() => null);
    setAcaoEmCurso(null);

    if (!resposta?.ok || !corpo?.ok) {
      setErroDeAcao(
        corpo?.motivo || "Não deu para completar essa ação. Tente de novo.",
      );
      return;
    }

    await perguntarStatus();
  }

  return (
    <Cartao titulo="WhatsApp">
      <p className="mb-6 max-w-2xl text-sm font-medium text-black/55">
        Conecte o número de WhatsApp da clínica para a Helô atender por ele.
        Abra o WhatsApp no seu celular, acesse{" "}
        <strong className="font-bold text-herval-preto">
          Aparelhos conectados
        </strong>
        , selecione{" "}
        <strong className="font-bold text-herval-preto">
          Conectar aparelho
        </strong>{" "}
        e escaneie o QR Code que aparece aqui.
      </p>

      <PainelDeStatus estado={estado} />

      {erroDeAcao && (
        <p
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-controle bg-herval-vermelho/10 px-3.5 py-3 text-sm font-medium text-herval-vermelho"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {erroDeAcao}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {(estado.status === "desconectado" || estado.status === "erro") && (
          <button
            type="button"
            onClick={() => executar("conectar")}
            disabled={acaoEmCurso !== null}
            className={botaoPrincipal}
          >
            {acaoEmCurso === "conectar" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <QrCode className="h-4 w-4" />
            )}
            {acaoEmCurso === "conectar" ? "Conectando…" : "Conectar WhatsApp"}
          </button>
        )}

        {(estado.status === "aguardando_qr" ||
          estado.status === "qr_expirado") && (
          <button
            type="button"
            onClick={() => executar("reconectar")}
            disabled={acaoEmCurso !== null}
            className={botaoSecundario}
          >
            {acaoEmCurso === "reconectar" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Gerar novo QR Code
          </button>
        )}

        {estado.status === "conectado" && (
          <button
            type="button"
            onClick={() => executar("desconectar")}
            disabled={acaoEmCurso !== null}
            className={botaoPerigo}
          >
            {acaoEmCurso === "desconectar" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Unplug className="h-4 w-4" />
            )}
            {acaoEmCurso === "desconectar" ? "Desconectando…" : "Desconectar"}
          </button>
        )}

        {estado.status === "conectado" && (
          <button
            type="button"
            onClick={() => executar("reconectar")}
            disabled={acaoEmCurso !== null}
            className={botaoSecundario}
          >
            {acaoEmCurso === "reconectar" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Reconectar
          </button>
        )}
      </div>
    </Cartao>
  );
}

const TEXTO_DO_STATUS: Record<Status, string> = {
  desconectado: "Não conectado",
  preparando: "Preparando a conexão…",
  aguardando_qr: "Aguardando leitura do QR Code",
  qr_expirado: "QR Code expirado",
  conectando: "Conectando…",
  conectado: "Conectado",
  erro: "Erro de conexão",
};

function PainelDeStatus({ estado }: { estado: EstadoDoStatus }) {
  const { status } = estado;

  if (status === "conectado") {
    return (
      <div className="flex items-center gap-3 rounded-card border border-herval-verde/30 bg-herval-verde/10 px-5 py-4">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-herval-verde" />
        <div>
          <p className="text-sm font-extrabold text-herval-preto">
            {TEXTO_DO_STATUS.conectado}
          </p>
          <p className="text-xs font-medium text-black/55">
            {estado.numeroConectado
              ? `Número: ${estado.numeroConectado}`
              : "A Helô já pode atender por este número."}
          </p>
        </div>
      </div>
    );
  }

  if (status === "aguardando_qr" || status === "qr_expirado") {
    return (
      <div className="flex flex-col items-center gap-4 rounded-card border border-black/10 bg-black/[0.02] px-5 py-6 text-center">
        {status === "qr_expirado" ? (
          <p className="text-sm font-bold text-herval-preto">
            O QR Code expirou. Gere um novo para continuar.
          </p>
        ) : estado.qrCodeBase64 ? (
          <img
            src={
              estado.qrCodeBase64.startsWith("data:")
                ? estado.qrCodeBase64
                : `data:image/png;base64,${estado.qrCodeBase64}`
            }
            alt="QR Code para conectar o WhatsApp"
            className="h-56 w-56 rounded-controle border border-black/10 bg-white p-2"
          />
        ) : (
          <Loader2 className="h-8 w-8 animate-spin text-black/40" />
        )}
        <p className="text-xs font-medium text-black/55">
          {TEXTO_DO_STATUS[status]}
        </p>
      </div>
    );
  }

  if (status === "preparando" || status === "conectando") {
    return (
      <div className="flex items-center gap-3 rounded-card border border-black/10 bg-black/[0.02] px-5 py-4">
        <Loader2 className="h-5 w-5 shrink-0 animate-spin text-black/40" />
        <p className="text-sm font-bold text-herval-preto">
          {TEXTO_DO_STATUS[status]}
        </p>
      </div>
    );
  }

  if (status === "erro") {
    return (
      <div className="flex items-center gap-3 rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-4">
        <AlertCircle className="h-5 w-5 shrink-0 text-herval-vermelho" />
        <div>
          <p className="text-sm font-extrabold text-herval-preto">
            {TEXTO_DO_STATUS.erro}
          </p>
          <p className="text-xs font-medium text-black/55">
            {estado.erroMensagem ?? "Tente conectar de novo em alguns instantes."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-card border border-black/10 bg-black/[0.02] px-5 py-4">
      <Smartphone className="h-5 w-5 shrink-0 text-black/40" />
      <p className="text-sm font-bold text-herval-preto">
        {TEXTO_DO_STATUS.desconectado}
      </p>
    </div>
  );
}
