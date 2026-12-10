import { redirect } from "next/navigation";
import Cabecalho from "@/components/Cabecalho";
import ListaDeEquipe from "@/components/ListaDeEquipe";
import ConvidarColaborador from "@/components/ConvidarColaborador";
import {
  carregarAutorizacao,
  ehColaboradorCrc,
  operacaoAtivaDoUsuario,
  PAPEIS,
} from "@/lib/autorizacao";
import { carregarEquipe } from "@/lib/dados/equipe";

/**
 * A Equipe: quem tem acesso ao painel desta clínica, e o convite para trazer
 * mais gente — sem precisar pedir para a Herval.
 *
 * `cliente_admin` abre em modo completo (ver `exigirClienteAdmin`, que
 * existe mas não é mais chamado diretamente aqui — a tranca ficou inline
 * porque agora há um segundo papel). `colaborador_crc` abre em modo
 * **só leitura**, na clínica escolhida no seletor do cabeçalho: vê quem tem
 * acesso, sem o convite e sem o controle de telas por colaborador — ele não
 * concede nem revoga acesso de ninguém, isso é decisão do `cliente_admin` da
 * clínica ou da Herval. Qualquer outro papel cai na Visão Geral.
 *
 * A clínica nunca vem da URL nem de formulário: para `cliente_admin` é
 * sempre `autorizacao.operacaoId`, a da própria sessão; para `colaborador_crc`
 * é `operacaoAtivaDoUsuario`, já validada contra o vínculo ativo.
 *
 * Sem `export const dynamic`, pelo mesmo motivo das outras telas do painel: a
 * leitura passa pelo cliente do Supabase, que lê os cookies da sessão, e isso
 * já torna a página dinâmica.
 */
export default async function PaginaEquipe() {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) redirect("/login");

  const souClienteAdmin =
    autorizacao.autorizado && autorizacao.papel === PAPEIS.CLIENTE_ADMIN;
  const souColaboradorCrc = ehColaboradorCrc(autorizacao);

  if (!souClienteAdmin && !souColaboradorCrc) redirect("/visao-geral");

  const clinicaId = souClienteAdmin
    ? (autorizacao.operacaoId as number)
    : operacaoAtivaDoUsuario(autorizacao);

  // colaborador_crc sem nenhuma clínica escolhida ainda (ou sem vínculo
  // ativo): nada para ler, e não é falha — é a tela pedindo para escolher
  // uma clínica no cabeçalho antes.
  if (clinicaId === null) {
    return (
      <div className="space-y-6">
        <Cabecalho
          titulo="Equipe"
          descricao="Escolha uma clínica no cabeçalho para ver quem tem acesso a ela."
        />
      </div>
    );
  }

  const { membros, falha } = await carregarEquipe(clinicaId);

  return (
    <div className="space-y-6">
      <Cabecalho
        titulo="Equipe"
        descricao={
          souColaboradorCrc
            ? "Quem tem acesso ao painel desta clínica."
            : "Quem tem acesso ao painel da sua clínica, e o convite para trazer mais gente."
        }
      />

      {falha ? (
        <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
          <p className="text-sm font-medium text-black/60">{falha}</p>
        </div>
      ) : (
        <ListaDeEquipe
          membros={membros}
          idDeQuemEstaLogado={autorizacao.usuarioId}
          somenteLeitura={souColaboradorCrc}
        />
      )}

      {!souColaboradorCrc && <ConvidarColaborador />}
    </div>
  );
}
