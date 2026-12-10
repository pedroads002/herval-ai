import { carregarAutorizacao, ehHervalAdmin } from "@/lib/autorizacao";
import { criarClienteAdmin } from "@/lib/supabase/admin";

/**
 * Revoga o vínculo de um `colaborador_crc` com uma clínica.
 *
 * Nunca apaga a linha de `colaborador_clinicas` — só marca `status =
 * 'revogado'` com `revogado_em`/`revogado_por`. Apagar perderia o histórico
 * que `colaborador_atividades` depende de poder cruzar depois, e o próprio
 * desenho do módulo exige preservar histórico mesmo após desligar o acesso.
 * Os outros vínculos do mesmo colaborador (outras clínicas) não são tocados.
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

  const { data: vinculo, error: erroDaBusca } = await clienteAdmin
    .from("colaborador_clinicas")
    .select("status")
    .eq("usuario_id", usuarioId)
    .eq("clinica_id", clinicaId)
    .maybeSingle();

  if (erroDaBusca || !vinculo) return recusar("Vínculo não encontrado.", 404);
  if (vinculo.status !== "ativo") {
    return recusar("Este vínculo já está revogado.", 409);
  }

  const { error: erroDoUpdate } = await clienteAdmin
    .from("colaborador_clinicas")
    .update({
      status: "revogado",
      revogado_em: new Date().toISOString(),
      revogado_por: autorizacao.usuarioId,
    })
    .eq("usuario_id", usuarioId)
    .eq("clinica_id", clinicaId);

  if (erroDoUpdate) {
    return recusar("Não deu para revogar o vínculo. Tente de novo.", 500);
  }

  await clienteAdmin.from("colaborador_atividades").insert({
    usuario_id: usuarioId,
    clinica_id: clinicaId,
    tipo_acao: "vinculo_revogado",
    tabela_afetada: "colaborador_clinicas",
    registro_id: String(clinicaId),
    detalhe: { revogado_por: autorizacao.usuarioId },
  });

  return Response.json({ ok: true });
}
