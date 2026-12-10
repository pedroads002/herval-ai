import { carregarAutorizacao, ehHervalAdmin, PAPEIS } from "@/lib/autorizacao";
import { criarClienteAdmin } from "@/lib/supabase/admin";

/**
 * Vincula um `colaborador_crc` a uma clínica — a única porta de
 * `colaborador_clinicas` que escreve. Nem o próprio colaborador, nem o
 * `cliente_admin` da clínica, decidem isso: só a Herval, porque é ela que
 * sabe para quais clínicas cada CRC foi alocado.
 *
 * Reativa o vínculo se já existiu e foi revogado (`status` volta a 'ativo',
 * limpando `revogado_em`/`revogado_por`) em vez de duplicar a linha — a chave
 * primária composta já impede duplicidade, mas o `upsert` evita um erro de
 * conflito por algo que é, na prática, "religar o que foi desligado".
 */

type Corpo = {
  usuarioId?: unknown;
  clinicaId?: unknown;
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
      "Vínculo não está configurado neste ambiente (falta SUPABASE_SERVICE_ROLE_KEY).",
      503,
    );
  }

  const corpo = ((await request.json().catch(() => ({}))) ?? {}) as Corpo;

  const usuarioId = typeof corpo.usuarioId === "string" ? corpo.usuarioId : "";
  if (usuarioId === "") return recusar("Colaborador inválido.", 400);

  const clinicaId = Number(corpo.clinicaId);
  if (!Number.isInteger(clinicaId) || clinicaId <= 0) {
    return recusar("Clínica inválida.", 400);
  }

  const { data: linhaAlvo, error: erroDaLinha } = await clienteAdmin
    .from("autorizacoes")
    .select("papel, ativo")
    .eq("usuario_id", usuarioId)
    .maybeSingle();

  if (erroDaLinha || !linhaAlvo) return recusar("Colaborador não encontrado.", 404);
  if (linhaAlvo.papel !== PAPEIS.COLABORADOR_CRC) {
    return recusar("Este usuário não é um colaborador CRC.", 409);
  }
  if (!linhaAlvo.ativo) {
    return recusar("Este colaborador está desativado.", 409);
  }

  const { data: clinica, error: erroDaClinica } = await clienteAdmin
    .from("clinicas")
    .select("id, nome")
    .eq("id", clinicaId)
    .maybeSingle();

  if (erroDaClinica || !clinica) return recusar("Clínica não encontrada.", 404);

  const { error: erroDoVinculo } = await clienteAdmin
    .from("colaborador_clinicas")
    .upsert(
      {
        usuario_id: usuarioId,
        clinica_id: clinicaId,
        status: "ativo",
        concedido_por: autorizacao.usuarioId,
        revogado_em: null,
        revogado_por: null,
      },
      { onConflict: "usuario_id,clinica_id" },
    );

  if (erroDoVinculo) {
    return recusar("Não deu para salvar o vínculo. Tente de novo.", 500);
  }

  await clienteAdmin.from("colaborador_atividades").insert({
    usuario_id: usuarioId,
    clinica_id: clinicaId,
    tipo_acao: "vinculo_concedido",
    tabela_afetada: "colaborador_clinicas",
    registro_id: String(clinicaId),
    detalhe: { concedido_por: autorizacao.usuarioId },
  });

  return Response.json({ ok: true, clinica: clinica.nome });
}
