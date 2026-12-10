import { carregarAutorizacao, ehHervalAdmin, PAPEIS } from "@/lib/autorizacao";
import { criarClienteAdmin } from "@/lib/supabase/admin";

/**
 * Ativa ou desativa a conta de um `colaborador_crc`.
 *
 * Desativar aqui é igual ao resto do projeto: `autorizacoes.ativo = false`
 * tranca o login (é o que `carregarAutorizacao` já confere para qualquer
 * papel), sem apagar nada. Os vínculos em `colaborador_clinicas` não são
 * tocados — ficam intactos para o caso de reativação, e o histórico em
 * `colaborador_atividades` nunca depende de `ativo` para existir.
 */

type Corpo = {
  usuarioId?: unknown;
  ativo?: unknown;
};

function recusar(motivo: string, status: number) {
  return Response.json({ ok: false, motivo }, { status });
}

export async function POST(request: Request) {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) return recusar("Sessão expirada.", 401);

  if (!ehHervalAdmin(autorizacao)) {
    return recusar("Acesso não autorizado.", 403);
  }

  const clienteAdmin = criarClienteAdmin();
  if (!clienteAdmin) {
    return recusar(
      "Operação não está configurada neste ambiente (falta SUPABASE_SERVICE_ROLE_KEY).",
      503,
    );
  }

  const corpo = ((await request.json().catch(() => ({}))) ?? {}) as Corpo;

  const usuarioId = typeof corpo.usuarioId === "string" ? corpo.usuarioId : "";
  if (usuarioId === "") return recusar("Colaborador inválido.", 400);

  if (typeof corpo.ativo !== "boolean") {
    return recusar("Estado inválido.", 400);
  }

  const { data: linhaAlvo, error: erroDaLinha } = await clienteAdmin
    .from("autorizacoes")
    .select("papel")
    .eq("usuario_id", usuarioId)
    .maybeSingle();

  if (erroDaLinha || !linhaAlvo) return recusar("Colaborador não encontrado.", 404);
  if (linhaAlvo.papel !== PAPEIS.COLABORADOR_CRC) {
    return recusar("Este usuário não é um colaborador CRC.", 409);
  }

  const { error: erroDoUpdate } = await clienteAdmin
    .from("autorizacoes")
    .update({ ativo: corpo.ativo, atualizado_em: new Date().toISOString() })
    .eq("usuario_id", usuarioId);

  if (erroDoUpdate) {
    return recusar("Não deu para salvar. Tente de novo.", 500);
  }

  return Response.json({ ok: true, ativo: corpo.ativo });
}
