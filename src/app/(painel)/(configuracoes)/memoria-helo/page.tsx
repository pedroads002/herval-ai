import Cabecalho from "@/components/Cabecalho";
import GerenciadorMemoriaHelo from "@/components/GerenciadorMemoriaHelo";
import { exigirHervalAdmin } from "@/lib/autorizacao";
import { carregarMemoriaDaHelo } from "@/lib/dados/memoriaHelo";

export default async function PaginaMemoriaDaHelo() {
  // Tela exclusiva da Herval: a memória muda o jeito de a Helô atender.
  await exigirHervalAdmin();

  const dados = await carregarMemoriaDaHelo();

  return (
    <>
      <Cabecalho
        titulo="Memória da Helô"
        descricao="As regras que a Helô lê antes de cada resposta. Só entra o que você aprova."
      />
      <GerenciadorMemoriaHelo dados={dados} />
    </>
  );
}
