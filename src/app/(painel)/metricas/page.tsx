import { redirect } from "next/navigation";
import Cabecalho from "@/components/Cabecalho";
import {
  carregarAutorizacao,
  ehColaboradorCrc,
  operacaoAtivaDoUsuario,
} from "@/lib/autorizacao";
import { carregarMetricasDoColaborador } from "@/lib/dados/metricasColaborador";

const DIAS_DO_PERIODO = 30;

/**
 * "Métricas", só para `colaborador_crc`: o próprio desempenho, não o da
 * clínica (isso já existe em Visão Geral e Relatórios, que o CRC também
 * acessa). Conta as próprias ações gravadas em `colaborador_atividades`
 * desde o incremento 7 — etapa movida, consulta marcada, tarefa decidida etc.
 *
 * Igual à Equipe e a Configurações da clínica: a clínica nunca vem da URL,
 * é sempre `operacaoAtivaDoUsuario`, a escolhida no seletor do cabeçalho.
 */
export default async function PaginaMetricas() {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) redirect("/login");
  if (!ehColaboradorCrc(autorizacao)) redirect("/visao-geral");

  const clinicaId = operacaoAtivaDoUsuario(autorizacao);

  const { porTipo, total, falha } = await carregarMetricasDoColaborador(
    autorizacao.usuarioId,
    clinicaId,
    DIAS_DO_PERIODO,
  );

  return (
    <div className="space-y-6">
      <Cabecalho
        titulo="Métricas"
        descricao={`Suas próprias ações nos últimos ${DIAS_DO_PERIODO} dias, na clínica selecionada.`}
      />

      {falha ? (
        <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
          <p className="text-sm font-medium text-black/60">{falha}</p>
        </div>
      ) : total === 0 ? (
        <div className="rounded-card border border-black/10 bg-herval-branco px-5 py-6 shadow-card">
          <p className="text-sm font-medium text-black/55">
            Nenhuma ação registrada neste período.
          </p>
        </div>
      ) : (
        <section className="rounded-card border border-black/10 bg-herval-branco p-5 shadow-card">
          <h2 className="text-sm font-bold text-herval-preto">
            Total: {total}
          </h2>
          <ul className="mt-4 divide-y divide-black/5">
            {porTipo.map(({ tipoAcao, quantidade }) => (
              <li
                key={tipoAcao}
                className="flex items-center justify-between py-3"
              >
                <span className="text-sm font-medium text-herval-preto">
                  {tipoAcao}
                </span>
                <span className="text-sm font-bold text-herval-preto">
                  {quantidade}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
