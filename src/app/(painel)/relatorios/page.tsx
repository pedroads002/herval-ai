import Cabecalho from "@/components/Cabecalho";
import AvisoDeCorte from "@/components/AvisoDeCorte";
import PainelRelatorios from "@/components/PainelRelatorios";
import { carregarRelatorios } from "@/lib/dados/relatorios";
import {
  carregarAutorizacao,
  ehOperacaoUnica,
  exigirTela,
  operacaoAtivaDoUsuario,
  TELAS_CONTROLAVEIS,
} from "@/lib/autorizacao";

/**
 * Os Relatórios.
 *
 * Passaram a ler o banco. Antes a tela consumia memória do navegador semeada
 * por arquivos vazios — tabela sem nenhuma linha para todo mundo, em produção.
 *
 * `autorizacao` vem antes da leitura dos dados, e não em paralelo (como era):
 * o cliente só pode ler a própria clínica, e isso precisa da autorização
 * resolvida para filtrar `leads` já na query (ver `carregarRelatorios`), não
 * depois, na tela. `exigirTela` e o texto do seletor reaproveitam a mesma
 * `autorizacao` — não dobra a ida ao banco. Um colaborador sem Relatórios
 * liberado cai na Visão Geral antes de montar a tela; o menu já escondia o
 * link, isto tranca quem digita o endereço direto.
 *
 * Sem `export const dynamic`, pelo mesmo motivo do Funil e da Visão Geral: ler
 * os cookies da sessão já torna a página dinâmica.
 */
export default async function PaginaRelatorios() {
  const autorizacao = await carregarAutorizacao();

  await exigirTela(TELAS_CONTROLAVEIS.RELATORIOS, autorizacao);

  // Quem é cliente (ou colaborador_crc, na clínica escolhida) só tem a
  // própria clínica em `dados.clinicas` — o seletor não teria o que
  // oferecer. Ver `seletorDeClinica` em `PainelRelatorios`.
  const clienteLogado = ehOperacaoUnica(autorizacao);

  const dados = await carregarRelatorios(operacaoAtivaDoUsuario(autorizacao));

  return (
    <>
      <Cabecalho
        titulo="Relatórios"
        descricao={
          clienteLogado
            ? "Desempenho comercial da sua operação, por período."
            : "Desempenho comercial de todas as clínicas atendidas, por período."
        }
      />
      <AvisoDeCorte aviso={dados.aviso} />
      <PainelRelatorios dados={dados} seletorDeClinica={!clienteLogado} />
    </>
  );
}
