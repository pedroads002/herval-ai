import { cookies } from "next/headers";
import {
  carregarAutorizacao,
  COOKIE_CLINICA_SELECIONADA,
  ehColaboradorCrc,
} from "@/lib/autorizacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";

/**
 * Troca qual clínica vinculada o `colaborador_crc` está vendo agora.
 *
 * Só grava o cookie depois de confirmar, no próprio banco (com a sessão do
 * usuário, não `service_role`), que existe vínculo ATIVO para esta clínica —
 * a seleção do navegador nunca é tratada como prova de acesso. A policy de
 * `colaborador_clinicas` já restringe a leitura à própria linha, então esta
 * consulta não pode, por engano, confirmar o vínculo de outra pessoa.
 */

type Corpo = {
  clinicaId?: unknown;
};

function recusar(motivo: string, status: number) {
  return Response.json({ ok: false, motivo }, { status });
}

export async function POST(request: Request) {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) return recusar("Sessão expirada.", 401);
  if (!ehColaboradorCrc(autorizacao)) {
    return recusar("Acesso não autorizado.", 403);
  }

  const corpo = ((await request.json().catch(() => ({}))) ?? {}) as Corpo;
  const clinicaId = Number(corpo.clinicaId);
  if (!Number.isInteger(clinicaId) || clinicaId <= 0) {
    return recusar("Clínica inválida.", 400);
  }

  const supabase = await criarClienteServidor();
  const { data: vinculo, error } = await supabase
    .from("colaborador_clinicas")
    .select("clinica_id")
    .eq("usuario_id", autorizacao.usuarioId)
    .eq("clinica_id", clinicaId)
    .eq("status", "ativo")
    .maybeSingle();

  if (error || !vinculo) {
    return recusar("Você não está vinculado a esta clínica.", 403);
  }

  const armazem = await cookies();
  armazem.set(COOKIE_CLINICA_SELECIONADA, String(clinicaId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return Response.json({ ok: true, clinicaId });
}
