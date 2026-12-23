import Cabecalho from "@/components/Cabecalho";
import SimuladorIa from "@/components/SimuladorIa";
import { exigirHervalAdmin } from "@/lib/autorizacao";
import { carregarTesteIa } from "@/lib/dados/testeIa";

export default async function PaginaTesteIa({
  searchParams,
}: {
  searchParams: Promise<{ [chave: string]: string | string[] | undefined }>;
}) {
  // Tela exclusiva da Herval. Ver `exigirHervalAdmin`.
  await exigirHervalAdmin();

  const parametros = await searchParams;
  const bruto = Array.isArray(parametros.clinica)
    ? parametros.clinica[0]
    : parametros.clinica;
  const numero = Number(bruto);
  const escolha =
    bruto === "modelos"
      ? "modelos"
      : Number.isInteger(numero) && numero > 0
        ? numero
        : "primeira";

  const dados = await carregarTesteIa(escolha);

  return (
    <>
      <Cabecalho
        titulo="Teste da IA"
        descricao="Monte e confira, por clínica, como a IA conversa: roteiros seus, com os dados cadastrados de cada uma."
      />
      <SimuladorIa dados={dados} />
    </>
  );
}
