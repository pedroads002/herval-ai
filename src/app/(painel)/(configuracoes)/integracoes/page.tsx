import Cabecalho from "@/components/Cabecalho";
import PainelIntegracoes from "@/components/PainelIntegracoes";
import { exigirHervalAdmin } from "@/lib/autorizacao";
import { carregarIntegracoes } from "@/lib/dados/integracoes";

export default async function PaginaIntegracoes({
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
  const escolha = Number.isInteger(numero) && numero > 0 ? numero : null;

  const dados = await carregarIntegracoes(escolha);

  return (
    <>
      <Cabecalho
        titulo="Integrações"
        descricao="Situação das conexões de cada clínica com WhatsApp, Meta e Google Agenda."
      />
      <PainelIntegracoes dados={dados} />
    </>
  );
}
