"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2 } from "lucide-react";

/**
 * O seletor de clínica do `colaborador_crc`, no cabeçalho — a única forma de
 * ele escolher qual das clínicas vinculadas está vendo agora.
 *
 * Grava a escolha em `/api/colaborador/selecionar-clinica`, que confere de
 * novo contra `colaborador_clinicas` antes de aceitar (nunca confia no que
 * este componente manda por si só). Depois do sucesso, `router.refresh()`
 * reexecuta o layout do painel — é ali que `carregarAutorizacao()` lê o
 * cookie e resolve a clínica selecionada de novo.
 *
 * **Ainda não existe nenhuma tela que use essa escolha para filtrar dado.**
 * Isto é só o controle: grava e mostra qual está selecionada. Visão Geral,
 * Atendimento, Funil etc. continuam, por ora, tratando `colaborador_crc` como
 * a Herval (sem filtro de clínica aplicado a partir daqui) — é a próxima
 * etapa, feita tela por tela.
 */
export default function SeletorDeClinicaDoColaborador({
  clinicas,
  selecionadaId,
}: {
  clinicas: { id: number; nome: string }[];
  selecionadaId: number | null;
}) {
  const router = useRouter();
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function escolher(valor: string) {
    const clinicaId = Number(valor);
    if (!Number.isInteger(clinicaId) || clinicaId <= 0) return;

    setErro(null);
    setCarregando(true);

    const resposta = await fetch("/api/colaborador/selecionar-clinica", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clinicaId }),
    }).catch(() => null);

    const corpo = await resposta?.json().catch(() => null);

    if (!resposta || !corpo?.ok) {
      setErro(corpo?.motivo || "Não deu para selecionar. Tente de novo.");
      setCarregando(false);
      return;
    }

    setCarregando(false);
    router.refresh();
  }

  if (clinicas.length === 0) {
    return (
      <span className="hidden items-center gap-1.5 text-xs font-medium text-black/45 sm:inline-flex">
        <Building2 className="h-3.5 w-3.5" />
        Nenhuma clínica vinculada ainda
      </span>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <Building2 className="hidden h-4 w-4 shrink-0 text-black/40 sm:block" />
      <select
        value={selecionadaId ?? ""}
        onChange={(e) => escolher(e.target.value)}
        disabled={carregando}
        aria-label="Clínica selecionada"
        className="max-w-[10rem] truncate rounded-controle border border-black/15 bg-herval-branco px-2.5 py-1.5 text-xs font-bold text-herval-preto outline-none transition-colors focus:border-herval-verde disabled:opacity-50 sm:max-w-[14rem] sm:text-sm"
      >
        <option value="" disabled>
          Escolha a clínica
        </option>
        {clinicas.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
          </option>
        ))}
      </select>
      {carregando && <Loader2 className="h-3.5 w-3.5 animate-spin text-black/40" />}
      {erro && <span className="text-xs font-medium text-herval-vermelho">{erro}</span>}
    </div>
  );
}
