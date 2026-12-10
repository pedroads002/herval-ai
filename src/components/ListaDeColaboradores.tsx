"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Link2,
  Loader2,
  Unlink,
  UserCog,
  Users,
} from "lucide-react";
import { Cartao, botaoPrincipal, botaoPerigo, botaoSecundario, rotulo, campoBase } from "@/components/cadastro/comuns";
import Etiqueta from "@/components/Etiqueta";
import type { Colaborador, ClinicaParaVincular } from "@/lib/dados/colaboradores";

/**
 * A lista de `colaborador_crc` (equipe interna da Herval Marketing) e, por
 * colaborador, as clínicas vinculadas — único lugar do painel que escreve em
 * `colaborador_clinicas`.
 *
 * Componente de cliente porque cada linha tem três ações próprias (vincular,
 * revogar, ativar/desativar), cada uma contra sua rota em
 * `/api/admin/colaboradores/*`, todas restritas a `herval_admin` no servidor
 * — este componente só evita oferecer o botão errado (ex.: vincular clínica
 * já vinculada), não é a tranca de verdade.
 *
 * Toda gravação termina em `router.refresh()`: a lista só muda quando o
 * servidor confirmar, nunca por otimismo local — um vínculo rejeitado pelo
 * banco não pode parecer concedido na tela.
 */
export default function ListaDeColaboradores({
  colaboradores,
  clinicas,
}: {
  colaboradores: Colaborador[];
  clinicas: ClinicaParaVincular[];
}) {
  return (
    <Cartao titulo="Quem já foi convidado">
      {colaboradores.length === 0 ? (
        <p className="flex items-center gap-2.5 text-sm font-medium text-black/55">
          <Users className="h-4 w-4 shrink-0 text-black/35" />
          Nenhum colaborador CRC convidado ainda.
        </p>
      ) : (
        <ul className="divide-y divide-black/10">
          {colaboradores.map((colaborador) => (
            <LinhaDoColaborador
              key={colaborador.usuarioId}
              colaborador={colaborador}
              clinicas={clinicas}
            />
          ))}
        </ul>
      )}
    </Cartao>
  );
}

function LinhaDoColaborador({
  colaborador,
  clinicas,
}: {
  colaborador: Colaborador;
  clinicas: ClinicaParaVincular[];
}) {
  const router = useRouter();
  const [emAndamento, setEmAndamento] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [clinicaEscolhida, setClinicaEscolhida] = useState("");

  const vinculosAtivos = colaborador.vinculos.filter((v) => v.status === "ativo");
  const vinculosRevogados = colaborador.vinculos.filter((v) => v.status === "revogado");

  const idsVinculados = new Set(vinculosAtivos.map((v) => v.clinicaId));
  const clinicasDisponiveis = clinicas.filter((c) => !idsVinculados.has(c.id));

  async function chamar(rota: string, corpo: Record<string, unknown>, chave: string) {
    setErro(null);
    setEmAndamento(chave);

    const resposta = await fetch(rota, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    }).catch(() => null);

    const resultado = await resposta?.json().catch(() => null);

    if (!resposta || !resultado?.ok) {
      setErro(resultado?.motivo || "Não deu para concluir. Tente de novo.");
      setEmAndamento(null);
      return;
    }

    setEmAndamento(null);
    router.refresh();
  }

  function vincular() {
    const clinicaId = Number(clinicaEscolhida);
    if (!Number.isInteger(clinicaId) || clinicaId <= 0) return;
    chamar(
      "/api/admin/colaboradores/vincular-clinica",
      { usuarioId: colaborador.usuarioId, clinicaId },
      "vincular",
    ).then(() => setClinicaEscolhida(""));
  }

  function revogar(clinicaId: number) {
    chamar(
      "/api/admin/colaboradores/desvincular-clinica",
      { usuarioId: colaborador.usuarioId, clinicaId },
      `revogar-${clinicaId}`,
    );
  }

  function alternarAtivo() {
    chamar(
      "/api/admin/colaboradores/ativar-desativar",
      { usuarioId: colaborador.usuarioId, ativo: !colaborador.ativo },
      "ativo",
    );
  }

  return (
    <li className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-herval-preto">
            {colaborador.nome}
          </p>
          {colaborador.email && (
            <p className="truncate text-xs font-medium text-black/45">
              {colaborador.email}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          <Etiqueta
            texto={colaborador.ativo ? "Ativo" : "Desativado"}
            tom={colaborador.ativo ? "verde" : "preto"}
          />
          <button
            type="button"
            onClick={alternarAtivo}
            disabled={emAndamento === "ativo"}
            className={colaborador.ativo ? botaoPerigo : botaoSecundario}
          >
            {emAndamento === "ativo" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserCog className="h-3.5 w-3.5" />
            )}
            {colaborador.ativo ? "Desativar" : "Ativar"}
          </button>
        </div>
      </div>

      <div>
        <p className={rotulo}>Clínicas vinculadas</p>
        {vinculosAtivos.length === 0 ? (
          <p className="text-sm font-medium text-black/45">Nenhuma clínica vinculada.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {vinculosAtivos.map((vinculo) => (
              <li
                key={vinculo.clinicaId}
                className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-black/[0.02] px-3.5 py-2 text-xs font-bold text-herval-preto"
              >
                {vinculo.clinicaNome}
                <button
                  type="button"
                  onClick={() => revogar(vinculo.clinicaId)}
                  disabled={emAndamento === `revogar-${vinculo.clinicaId}`}
                  title="Revogar vínculo"
                  className="text-black/40 transition-colors hover:text-herval-vermelho disabled:opacity-50"
                >
                  {emAndamento === `revogar-${vinculo.clinicaId}` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Unlink className="h-3.5 w-3.5" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {clinicasDisponiveis.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-56">
            <label className={rotulo} htmlFor={`vincular-${colaborador.usuarioId}`}>
              Vincular a uma clínica
            </label>
            <select
              id={`vincular-${colaborador.usuarioId}`}
              value={clinicaEscolhida}
              onChange={(e) => setClinicaEscolhida(e.target.value)}
              className={campoBase}
            >
              <option value="">Escolha a clínica</option>
              {clinicasDisponiveis.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={vincular}
            disabled={clinicaEscolhida === "" || emAndamento === "vincular"}
            className={botaoPrincipal}
          >
            {emAndamento === "vincular" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Link2 className="h-4 w-4" />
            )}
            Vincular
          </button>
        </div>
      )}

      {vinculosRevogados.length > 0 && (
        <p className="text-xs font-medium text-black/40">
          Revogadas: {vinculosRevogados.map((v) => v.clinicaNome).join(", ")}.
        </p>
      )}

      {erro && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-controle bg-herval-vermelho/10 px-3.5 py-3 text-sm font-medium text-herval-vermelho"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {erro}
        </p>
      )}
    </li>
  );
}
