import Cabecalho from "@/components/Cabecalho";
import GerenciadorFollowUp from "@/components/GerenciadorFollowUp";
import { exigirHervalAdmin } from "@/lib/autorizacao";
import { carregarFollowUp } from "@/lib/dados/followUp";

export default async function PaginaReguaAutomacao({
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
    Number.isInteger(numero) && numero > 0 ? numero : ("padrao" as const);

  const dados = await carregarFollowUp(escolha);

  return (
    <>
      <Cabecalho
        titulo="Régua de Automação"
        descricao="Textos e tempo de espera de cada mensagem de follow-up enviada pela IA, por clínica."
      />
      <GerenciadorFollowUp dados={dados} />
    </>
  );
}
