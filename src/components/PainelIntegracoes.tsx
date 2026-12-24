"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Megaphone, MessageCircle, Check, Minus } from "lucide-react";
import Etiqueta, { type TomEtiqueta } from "@/components/Etiqueta";
import type { DadosDeIntegracoes } from "@/lib/dados/integracoes";
import type { CartaoDeIntegracao } from "@/data/integracoes";

const campoBase =
  "w-full rounded-controle border border-black/15 bg-herval-branco px-4 py-3 text-sm text-herval-preto outline-none transition-colors focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20";

const icones = {
  whatsapp: MessageCircle,
  meta: Megaphone,
  agenda: CalendarDays,
} as const;

function tom(cartao: CartaoDeIntegracao): TomEtiqueta {
  return cartao.situacao === "conectada" ? "verde" : "contorno";
}

/**
 * Integrações de uma clínica, só para ler. O filtro escolhe a clínica; os
 * cartões mostram o que está ligado e o que falta. Nada aqui grava nem
 * mexe em conexão: ver `lib/dados/integracoes.ts`.
 */
export default function PainelIntegracoes({
  dados,
}: {
  dados: DadosDeIntegracoes;
}) {
  const router = useRouter();
  const [trocando, iniciarTroca] = useTransition();

  if (dados.falha) {
    return (
      <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
        <p className="text-sm font-bold text-herval-preto">
          Não deu para carregar as integrações.
        </p>
        <p className="mt-1 text-sm font-medium text-black/60">{dados.falha}</p>
      </div>
    );
  }

  function trocarClinica(valor: string) {
    iniciarTroca(() =>
      router.push(valor === "" ? "/integracoes" : `/integracoes?clinica=${valor}`),
    );
  }

  return (
    <div className="space-y-6">
      <label className="block max-w-sm">
        <span className="text-[11px] font-bold uppercase tracking-wide text-black/45">
          Clínica
        </span>
        <select
          value={dados.clinicaEscolhida === null ? "" : String(dados.clinicaEscolhida)}
          onChange={(e) => trocarClinica(e.target.value)}
          disabled={trocando}
          className={`mt-1.5 ${campoBase}`}
        >
          <option value="">Escolha uma clínica…</option>
          {dados.clinicas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </label>

      {dados.clinicaEscolhida === null ? (
        <p className="rounded-controle border border-dashed border-black/20 bg-black/[0.03] px-5 py-4 text-sm font-medium text-black/60">
          Escolha uma clínica para ver o que está ligado e o que falta em
          cada integração. Esta tela só mostra a situação: não altera nada.
        </p>
      ) : (
        <div className="grid gap-7 sm:grid-cols-2 xl:grid-cols-3">
          {dados.cartoes.map((cartao) => {
            const Icone = icones[cartao.id];
            return (
              <div
                key={cartao.id}
                className="flex flex-col rounded-card border border-black/10 bg-herval-branco p-8 shadow-card"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-controle bg-black/5 text-black/60">
                    <Icone className="h-5 w-5" />
                  </div>
                  <Etiqueta texto={cartao.etiqueta} tom={tom(cartao)} />
                </div>

                <h2 className="mt-6 text-lg font-extrabold tracking-tight text-herval-preto">
                  {cartao.nome}
                </h2>
                <p className="mt-2 text-sm font-medium text-black/60">
                  {cartao.descricao}
                </p>

                <ul className="mt-5 space-y-3">
                  {cartao.itens.map((item) => (
                    <li key={item.rotulo} className="flex items-start gap-2.5">
                      <span
                        className={[
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                          item.ok
                            ? "bg-herval-verde text-herval-preto"
                            : "border border-black/20 text-black/40",
                        ].join(" ")}
                      >
                        {item.ok ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Minus className="h-3 w-3" />
                        )}
                      </span>
                      <span className="text-xs font-medium text-black/55">
                        <strong className="block text-xs font-bold text-herval-preto">
                          {item.rotulo}
                        </strong>
                        {item.detalhe}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
