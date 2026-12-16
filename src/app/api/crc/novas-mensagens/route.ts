import { NextResponse } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import {
  carregarAutorizacao,
  ehColaboradorCrc,
  operacaoAtivaDoUsuario,
} from "@/lib/autorizacao";

/**
 * Diz qual é a última mensagem recebida de um lead na clínica que o
 * colaborador está atendendo. O navegador compara esse número com o da vez
 * anterior: se subiu, chegou mensagem nova e o alerta sonoro toca.
 *
 * **Só o `colaborador_crc` usa isto.** Qualquer outro papel recebe 403: o som
 * é decisão de produto para esse acesso, e a rota não deve virar um segundo
 * caminho de leitura de mensagens para quem não precisa dele.
 *
 * A clínica vem da sessão (`operacaoAtivaDoUsuario`, já validada contra o
 * vínculo ativo), nunca do pedido. A leitura usa o cliente da sessão, então a
 * RLS de `mensagens` continua valendo; o filtro por clínica é só para o som
 * seguir o seletor do cabeçalho.
 *
 * Devolve só um número — nenhum texto de mensagem sai daqui. Reação (emoji
 * sobre uma mensagem) não conta: não é mensagem nova a ser respondida.
 */
export async function GET() {
  if (!supabaseConfigurado()) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  const autorizacao = await carregarAutorizacao();
  if (!ehColaboradorCrc(autorizacao)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const clinicaId = operacaoAtivaDoUsuario(autorizacao);
  if (clinicaId === null) {
    // Sem clínica escolhida: nada a vigiar, e não é erro.
    return NextResponse.json({ ok: true, clinicaId: null, ultimoId: 0 });
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("mensagens")
    .select("id, leads!inner(clinica_id)")
    .eq("remetente_tipo", "Lead")
    .neq("formato", "reacao")
    .eq("leads.clinica_id", clinicaId)
    .order("id", { ascending: false })
    .limit(1);

  if (error) {
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  const ultimoId = data && data.length > 0 ? Number(data[0].id) : 0;
  return NextResponse.json(
    { ok: true, clinicaId, ultimoId },
    { headers: { "Cache-Control": "no-store" } },
  );
}
