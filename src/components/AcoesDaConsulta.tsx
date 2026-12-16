"use client";

import { useState } from "react";
import { CalendarClock, Check, X } from "lucide-react";
import { cancelarConsulta, remarcarConsulta } from "@/lib/acoes/agenda";

/**
 * Alterar data/horário e cancelar uma consulta agendada. Um componente só, nos
 * dois lugares onde a consulta aparece (chat do Atendimento e cartão da
 * Agenda), para as duas telas nunca divergirem.
 *
 * Quem grava são `remarcarConsulta` e `cancelarConsulta`, que conferem sessão, a
 * régua da agenda e o isolamento entre clínicas. Aqui só há o formulário. Vale
 * para equipe admin, cliente admin e colaborador: o RLS de `agendamentos` já
 * cobre os três.
 *
 * "Excluir" é cancelar: a consulta sai da grade e dos lembretes, mas fica no
 * histórico e na contagem de agendamentos.
 */
export default function AcoesDaConsulta({
  consultaId,
  dia,
  hora,
  compacto = false,
}: {
  consultaId: number;
  /** "AAAA-MM-DD". */
  dia: string;
  /** "HH:MM" ou "HH:MM:SS"; nulo quando só o dia foi combinado. */
  hora: string | null;
  compacto?: boolean;
}) {
  const [modo, setModo] = useState<"nenhum" | "alterar" | "cancelar">(
    "nenhum",
  );
  const [novoDia, setNovoDia] = useState(dia);
  const [novaHora, setNovaHora] = useState((hora ?? "").slice(0, 5));
  const [trabalhando, setTrabalhando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const botao = compacto
    ? "inline-flex flex-1 items-center justify-center gap-1 rounded border px-2 py-1 text-[10px] font-extrabold transition-colors disabled:opacity-60"
    : "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold transition-colors disabled:opacity-60";
  const campo =
    "w-full rounded-controle border border-black/15 bg-herval-branco px-2.5 py-1.5 text-xs font-medium text-herval-preto outline-none transition-colors focus:border-herval-verde focus:ring-2 focus:ring-herval-verde/25";

  function abrir(proximo: "alterar" | "cancelar") {
    setModo(proximo);
    setErro(null);
    setAviso(null);
    setNovoDia(dia);
    setNovaHora((hora ?? "").slice(0, 5));
  }

  async function executar(acao: () => Promise<{ ok: boolean; mensagem: string }>) {
    setTrabalhando(true);
    setErro(null);
    try {
      const resultado = await acao();
      if (!resultado.ok) {
        setErro(resultado.mensagem);
        return;
      }
      setModo("nenhum");
      setAviso(resultado.mensagem);
    } catch {
      setErro("Não deu para falar com o servidor. Tente de novo.");
    } finally {
      setTrabalhando(false);
    }
  }

  return (
    <div className="mt-2 border-t border-black/10 pt-2">
      {modo === "nenhum" && (
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => abrir("alterar")}
            className={`${botao} border-black/20 text-black/70 hover:border-herval-verde hover:text-herval-preto`}
          >
            <CalendarClock className="h-3 w-3" />
            Alterar data/horário
          </button>
          <button
            type="button"
            onClick={() => abrir("cancelar")}
            className={`${botao} border-black/20 text-black/65 hover:border-herval-vermelho hover:text-herval-vermelho`}
          >
            <X className="h-3 w-3" />
            Cancelar consulta
          </button>
        </div>
      )}

      {modo === "alterar" && (
        <form
          className="space-y-2"
          onSubmit={(evento) => {
            evento.preventDefault();
            void executar(() => remarcarConsulta(consultaId, novoDia, novaHora));
          }}
        >
          <div className="flex gap-2">
            <label className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-wide text-black/45">
                Data
              </span>
              <input
                type="date"
                required
                value={novoDia}
                disabled={trabalhando}
                onChange={(e) => {
                  setNovoDia(e.target.value);
                  setErro(null);
                }}
                className={`mt-1 ${campo}`}
              />
            </label>
            <label className="w-24 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wide text-black/45">
                Horário
              </span>
              <input
                type="time"
                required
                value={novaHora}
                disabled={trabalhando}
                onChange={(e) => {
                  setNovaHora(e.target.value);
                  setErro(null);
                }}
                className={`mt-1 ${campo}`}
              />
            </label>
          </div>
          <div className="flex gap-1.5">
            <button
              type="submit"
              disabled={trabalhando}
              className={`${botao} border-transparent bg-herval-verde text-herval-preto hover:bg-herval-verdeEscuro`}
            >
              <Check className="h-3 w-3" />
              {trabalhando ? "Salvando…" : "Salvar"}
            </button>
            <button
              type="button"
              disabled={trabalhando}
              onClick={() => setModo("nenhum")}
              className={`${botao} border-black/20 text-black/65 hover:text-herval-preto`}
            >
              Voltar
            </button>
          </div>
        </form>
      )}

      {modo === "cancelar" && (
        <div className="space-y-2">
          <p className="text-[11px] font-medium leading-snug text-black/65">
            Cancelar esta consulta? Ela sai da agenda e dos lembretes, e o lead
            volta para Reagendamento.
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={trabalhando}
              onClick={() => void executar(() => cancelarConsulta(consultaId))}
              className={`${botao} border-transparent bg-herval-preto text-herval-branco hover:bg-black/85`}
            >
              {trabalhando ? "Cancelando…" : "Sim, cancelar"}
            </button>
            <button
              type="button"
              disabled={trabalhando}
              onClick={() => setModo("nenhum")}
              className={`${botao} border-black/20 text-black/65 hover:text-herval-preto`}
            >
              Voltar
            </button>
          </div>
        </div>
      )}

      {erro && (
        <p
          role="alert"
          className="mt-2 rounded-controle bg-herval-vermelho/10 px-3 py-2 text-xs font-medium text-herval-preto"
        >
          {erro}
        </p>
      )}
      {aviso && modo === "nenhum" && (
        <p role="status" className="mt-2 text-[11px] font-bold text-black/55">
          {aviso}
        </p>
      )}
    </div>
  );
}
