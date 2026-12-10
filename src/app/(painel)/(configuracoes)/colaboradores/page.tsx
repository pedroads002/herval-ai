import Cabecalho from "@/components/Cabecalho";
import ConvidarColaboradorCrc from "@/components/ConvidarColaboradorCrc";
import ListaDeColaboradores from "@/components/ListaDeColaboradores";
import { exigirHervalAdmin } from "@/lib/autorizacao";
import { carregarColaboradores } from "@/lib/dados/colaboradores";

/**
 * A equipe interna da Herval Marketing (CRC multi-clínica) — não é a Equipe
 * de uma clínica (`/equipe`, do `cliente_admin`), e não é cadastro de
 * atendente de cliente.
 *
 * Tela exclusiva da Herval (ver `exigirHervalAdmin`): só ela convida um
 * `colaborador_crc`, decide a quais clínicas ele tem acesso e pode
 * desativar a conta. Nem o próprio colaborador, nem o `cliente_admin` de
 * uma clínica, têm qualquer controle sobre isso — ver o comentário em
 * `supabase/colaboradores-crc.sql`.
 *
 * Sem `export const dynamic`, mesmo motivo das outras telas do painel: a
 * leitura passa pelo cliente do Supabase, que lê os cookies da sessão.
 */
export default async function PaginaColaboradores() {
  await exigirHervalAdmin();

  const { colaboradores, clinicas, falha } = await carregarColaboradores();

  return (
    <div className="space-y-6">
      <Cabecalho
        titulo="Colaboradores"
        descricao="Equipe interna da Herval Marketing (CRC) com acesso a uma ou mais clínicas."
      />

      <ConvidarColaboradorCrc />

      {falha ? (
        <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
          <p className="text-sm font-medium text-black/60">{falha}</p>
        </div>
      ) : (
        <ListaDeColaboradores colaboradores={colaboradores} clinicas={clinicas} />
      )}
    </div>
  );
}
