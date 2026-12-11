import { NextResponse } from "next/server";
import {
  carregarAutorizacao,
  ehOperacaoUnica,
  operacaoAtivaDoUsuario,
} from "@/lib/autorizacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";

/**
 * Lê o status atual da conexão de WhatsApp da própria clínica.
 *
 * Só leitura: não chama n8n, não chama a Evolution API. É feita com o client
 * do usuário (RLS de `integracoes_whatsapp` vale normalmente), para ser
 * chamada em polling leve pela tela de QR enquanto a conexão não se
 * confirma — ver `src/components/IntegracaoWhatsapp.tsx`.
 *
 * Sem linha ainda para a clínica (nunca tentou conectar) devolve o estado
 * "desconectado" por padrão, em vez de erro: é a mesma clínica, só que sem
 * nenhuma tentativa registrada.
 */

function recusar(motivo: string, status: number) {
  return NextResponse.json({ ok: false, motivo }, { status });
}

export async function GET() {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) return recusar("Sua sessão expirou. Entre de novo.", 401);
  if (!ehOperacaoUnica(autorizacao)) {
    return recusar("Você não tem permissão para ver esta integração.", 403);
  }

  const clinicaId = operacaoAtivaDoUsuario(autorizacao);
  if (clinicaId === null) {
    return recusar("Nenhuma clínica selecionada.", 403);
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("integracoes_whatsapp")
    .select(
      "status, numero_conectado, qr_code_base64, qr_gerado_em, qr_expira_em, conectado_em, erro_mensagem, atualizado_em",
    )
    .eq("clinica_id", clinicaId)
    .maybeSingle();

  if (error) {
    return recusar("Não deu para ler o status agora. Tente de novo.", 502);
  }

  return NextResponse.json({
    ok: true,
    status: data?.status ?? "desconectado",
    numeroConectado: data?.numero_conectado ?? null,
    qrCodeBase64: data?.qr_code_base64 ?? null,
    qrGeradoEm: data?.qr_gerado_em ?? null,
    qrExpiraEm: data?.qr_expira_em ?? null,
    conectadoEm: data?.conectado_em ?? null,
    erroMensagem: data?.erro_mensagem ?? null,
  });
}
