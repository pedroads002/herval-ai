import Cabecalho from "@/components/Cabecalho";
import GerenciadorMemoriaHelo from "@/components/GerenciadorMemoriaHelo";
import { exigirAprovadorDaHelo } from "@/lib/autorizacao";
import { carregarMemoriaDaHelo } from "@/lib/dados/heloMemoria";

export default async function PaginaMemoriaDaHelo() {
  // Tela só de quem aprova (interruptor por pessoa). Ver `exigirAprovadorDaHelo`.
  await exigirAprovadorDaHelo();
  const { itens, clinicas, falha } = await carregarMemoriaDaHelo();

  return (
    <>
      <Cabecalho
        titulo="Memória da Helô"
        descricao="O que a Helô aprendeu e o que ela vai ler nas conversas. Só o que está aprovado entra; nada é aprovado sem você."
      />
      <GerenciadorMemoriaHelo itensIniciais={itens} clinicas={clinicas} falha={falha} />
    </>
  );
}
