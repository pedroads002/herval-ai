import Cabecalho from "@/components/Cabecalho";
import AvisoDeCorte from "@/components/AvisoDeCorte";
import PainelFunil from "@/components/PainelFunil";
import { carregarFunil } from "@/lib/dados/funil";
import {
  carregarAutorizacao,
  ehOperacaoUnica,
  exigirTela,
  operacaoAtivaDoUsuario,
  TELAS_CONTROLAVEIS,
} from "@/lib/autorizacao";

/**
 * O Funil.
 *
 * Passou a ler o banco: os leads moram em `leads`, e mover um card grava a etapa
 * de verdade. Antes desta tela o quadro lia um arquivo vazio no código — dezesseis
 * colunas em branco — e o movimento morava na memória do navegador.
 *
 * A altura cheia é de propósito, e é o que permite ao quadro dar teto às colunas:
 * sem um pai de altura conhecida, `max-h-full` lá dentro não tem do que ser metade.
 *
 * `exigirTela` reaproveita a `autorizacao` já carregada abaixo (ela já era
 * buscada para decidir o texto do seletor) — não dobra a ida ao banco. Um
 * colaborador sem Leads liberado cai na Visão Geral antes de montar o quadro;
 * o menu já escondia o link, isto tranca quem digita o endereço direto.
 *
 * Sem `export const dynamic`, pelo mesmo motivo da Agenda: a leitura passa pelo
 * cliente do Supabase, que lê os cookies da sessão, e isso já torna a página
 * dinâmica.
 */
export default async function PaginaFunil() {
  const autorizacao = await carregarAutorizacao();
  const { leads, clientes, falha, aviso } = await carregarFunil(
    operacaoAtivaDoUsuario(autorizacao),
  );

  await exigirTela(TELAS_CONTROLAVEIS.FUNIL, autorizacao);

  // Quem é cliente (ou colaborador_crc, na clínica escolhida) só tem a
  // própria clínica na lista — o seletor não teria o que oferecer. Ver
  // `seletorDeCliente` em `PainelFunil`.
  const clienteLogado = ehOperacaoUnica(autorizacao);

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0">
        <Cabecalho
          titulo="Funil"
          descricao={
            clienteLogado
              ? "Os leads distribuídos pelas etapas do pipeline. Mover um card grava a etapa e entra no histórico do lead."
              : "Os leads distribuídos pelas etapas do pipeline. Escolha o cliente para ver só o funil dele. Mover um card grava a etapa e entra no histórico do lead."
          }
        />
        <AvisoDeCorte aviso={aviso} />
      </div>
      <PainelFunil
        leads={leads}
        clientes={clientes}
        falha={falha}
        seletorDeCliente={!clienteLogado}
      />
    </div>
  );
}
