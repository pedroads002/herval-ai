import { NextResponse } from "next/server";
import {
  carregarAutorizacao,
  ehOperacaoUnica,
  operacaoAtivaDoUsuario,
} from "@/lib/autorizacao";

/**
 * Conectar, reconectar ou desconectar o WhatsApp da própria clínica.
 *
 * Mesmo desenho de `src/app/api/crc/enviar/route.ts`: esta rota não fala com
 * a Evolution API — ela chama um webhook do n8n, que guarda a única
 * credencial Evolution do projeto e faz a chamada de verdade. A clínica-alvo
 * nunca vem do corpo da requisição: sai de `operacaoAtivaDoUsuario`, ou seja,
 * da sessão de quem está logado (cliente_admin, cliente_operacional ou
 * colaborador_crc com a clínica já selecionada e validada).
 *
 * `ehOperacaoUnica` (não `ehCliente`) de propósito: o dono decidiu que
 * cliente_admin E cliente_operacional podem conectar/desconectar, e
 * `colaborador_crc` (que atende várias clínicas em nome da Herval) ganha o
 * mesmo botão para a clínica que estiver vendo no momento — é a mesma regra
 * que já vale para o resto das telas do cliente que este papel reaproveita.
 *
 * O webhook deste workflow no n8n usa a MESMA credencial Header Auth do
 * envio manual do CRC ("Header Auth Painel Helô") — por isso o token e o
 * cabeçalho caem no `N8N_ENVIO_TOKEN`/`N8N_ENVIO_HEADER` já configurados,
 * em vez de pedir um segredo novo. `N8N_INTEGRACAO_WHATSAPP_TOKEN`/`_HEADER`
 * existem só para o dia em que esta credencial for separada da do envio.
 */

const URL_DO_N8N = process.env.N8N_INTEGRACAO_WHATSAPP_URL ?? "";
const TOKEN_DO_N8N =
  process.env.N8N_INTEGRACAO_WHATSAPP_TOKEN ?? process.env.N8N_ENVIO_TOKEN ?? "";
const CABECALHO_DO_TOKEN =
  process.env.N8N_INTEGRACAO_WHATSAPP_HEADER ??
  process.env.N8N_ENVIO_HEADER ??
  "x-helo-token";

/** A Evolution pode demorar para responder (criar instância, gerar QR). */
const LIMITE_DE_ESPERA = 25_000;

const ACOES = ["conectar", "reconectar", "desconectar"] as const;
type Acao = (typeof ACOES)[number];

function ehAcaoConhecida(valor: unknown): valor is Acao {
  return (ACOES as readonly unknown[]).includes(valor);
}

type Pedido = { acao?: unknown };

function recusar(motivo: string, status: number) {
  return NextResponse.json({ ok: false, motivo }, { status });
}

export async function POST(request: Request) {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) return recusar("Sua sessão expirou. Entre de novo.", 401);
  if (!ehOperacaoUnica(autorizacao)) {
    return recusar("Você não tem permissão para gerenciar o WhatsApp.", 403);
  }

  const clinicaId = operacaoAtivaDoUsuario(autorizacao);
  if (clinicaId === null) {
    return recusar("Nenhuma clínica selecionada.", 403);
  }

  if (!URL_DO_N8N || !TOKEN_DO_N8N) {
    return recusar(
      "A conexão de WhatsApp não está configurada neste ambiente. Falta N8N_INTEGRACAO_WHATSAPP_URL ou N8N_INTEGRACAO_WHATSAPP_TOKEN.",
      503,
    );
  }

  let pedido: Pedido;
  try {
    pedido = (await request.json()) as Pedido;
  } catch {
    return recusar("Pedido malformado.", 400);
  }

  if (!ehAcaoConhecida(pedido.acao)) {
    return recusar("Ação inválida.", 400);
  }

  let resposta: Response;
  try {
    resposta = await fetch(URL_DO_N8N, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [CABECALHO_DO_TOKEN]: TOKEN_DO_N8N,
      },
      body: JSON.stringify({ clinicaId, acao: pedido.acao }),
      signal: AbortSignal.timeout(LIMITE_DE_ESPERA),
    });
  } catch {
    return recusar(
      "Não deu para falar com o serviço de conexão. Tente de novo em alguns segundos.",
      502,
    );
  }

  if (!resposta.ok) {
    return recusar(`O serviço de conexão recusou (HTTP ${resposta.status}).`, 502);
  }

  const resultado = (await resposta.json().catch(() => null)) as {
    ok?: boolean;
    motivo?: string;
  } | null;

  if (!resultado?.ok) {
    return recusar(resultado?.motivo ?? "Não deu para completar a ação.", 422);
  }

  return NextResponse.json({ ok: true });
}
