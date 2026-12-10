/**
 * Registro de atividade do `colaborador_crc`, em `colaborador_atividades`.
 *
 * Só este papel é registrado aqui — é o propósito da tabela (rastro das
 * ações de alguém com acesso a mais de uma clínica, para a Herval poder
 * auditar depois; ver `supabase/colaboradores-crc.sql`). Para `herval_admin`
 * e `cliente_admin`/`cliente_operacional` esta função não grava nada.
 *
 * A tabela não tem política de INSERT para `authenticated` (só SELECT, e só
 * para `herval_admin`) — por isso a gravação precisa do cliente de serviço,
 * e é por isso que esta função existe separada de cada ação: concentra num
 * lugar só quem importa `criarClienteAdmin` para isto, em vez de espalhar a
 * chave privilegiada pelos arquivos de ação.
 *
 * Nunca lança, e nunca é esperado que quem chama trate erro: a ação que está
 * sendo auditada já foi gravada antes de chegar aqui, e falhar em copiar o
 * registro de auditoria não deve desfazer, nem aparecer como erro de, algo
 * que já aconteceu de verdade.
 */

import { criarClienteAdmin } from "@/lib/supabase/admin";
import { ehColaboradorCrc, type Autorizacao } from "@/lib/autorizacao";

export async function registrarAtividadeDoColaborador(parametros: {
  autorizacao: Autorizacao | null | undefined;
  /** A clínica a que a ação se refere. `null` quando o lead não tem uma. */
  clinicaId: number | null;
  tipoAcao: string;
  tabelaAfetada: string;
  registroId: string;
  detalhe?: Record<string, unknown>;
}): Promise<void> {
  const { autorizacao } = parametros;
  if (!ehColaboradorCrc(autorizacao ?? null)) return;

  const clienteAdmin = criarClienteAdmin();
  if (!clienteAdmin) return;

  try {
    await clienteAdmin.from("colaborador_atividades").insert({
      usuario_id: autorizacao!.usuarioId,
      clinica_id: parametros.clinicaId,
      tipo_acao: parametros.tipoAcao,
      tabela_afetada: parametros.tabelaAfetada,
      registro_id: parametros.registroId,
      detalhe: parametros.detalhe ?? null,
    });
  } catch {
    // Melhor esforço — ver o comentário do arquivo.
  }
}
