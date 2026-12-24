import { NextResponse } from "next/server";
import { carregarAutorizacao, ehHervalAdmin } from "@/lib/autorizacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { LISTA_DE_CLIENTES_DE_TESTE } from "@/lib/clientesDeTeste";

/**
 * "Rodar com a Helô de verdade", da tela Teste da IA.
 *
 * Esta rota não fala com a IA: chama o workflow isolado do n8n
 * (`Helô - Teste da IA (isolado)`), que roda o cérebro da Helô com o cadastro
 * da clínica, **sem enviar nada a ninguém e sem gravar nada** (agenda, fotos,
 * nome e especialista são simulados; a memória vive só durante a rodada).
 * Mesmo desenho de `api/integracao/whatsapp/acao`: o n8n guarda as credenciais,
 * o painel só autentica, confere a clínica e repassa.
 *
 * Só a equipe Herval (ADM) usa. Cada fala do lead custa uma chamada à OpenAI
 * (~13 mil tokens de entrada), por isso o limite: 8 falas de 600 caracteres.
 *
 * O token e o cabeçalho são os mesmos do envio manual do CRC
 * (`N8N_ENVIO_TOKEN`/`N8N_ENVIO_HEADER`, credencial n8n "Header Auth Painel
 * Helô"), a não ser que `N8N_TESTE_IA_TOKEN`/`_HEADER` existam.
 */

export const maxDuration = 120;

const URL_DO_N8N = process.env.N8N_TESTE_IA_URL ?? "";
const TOKEN_DO_N8N =
  process.env.N8N_TESTE_IA_TOKEN ?? process.env.N8N_ENVIO_TOKEN ?? "";
const CABECALHO_DO_TOKEN =
  process.env.N8N_TESTE_IA_HEADER ??
  process.env.N8N_ENVIO_HEADER ??
  "x-helo-token";

const MAXIMO_DE_FALAS = 8;
const MAXIMO_DE_CARACTERES = 600;
/** 8 respostas de ~3 s cada, com folga para a OpenAI estar lenta. */
const LIMITE_DE_ESPERA = 110_000;

type Pedido = { clinica_id?: unknown; falas?: unknown };

type RodadaDoN8n = {
  indice?: unknown;
  fala_do_lead?: unknown;
  resposta_da_helo?: unknown;
  ferramentas_simuladas?: unknown;
};

function recusar(motivo: string, status: number) {
  return NextResponse.json({ ok: false, motivo }, { status });
}

export async function POST(request: Request) {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) return recusar("Sua sessão expirou. Entre de novo.", 401);
  if (!ehHervalAdmin(autorizacao)) {
    return recusar("Só a equipe da Herval roda este teste.", 403);
  }
  if (!supabaseConfigurado()) {
    return recusar("O Supabase não está configurado neste ambiente.", 503);
  }
  if (!URL_DO_N8N || !TOKEN_DO_N8N) {
    return recusar(
      "O teste com a Helô não está configurado neste ambiente. Falta N8N_TESTE_IA_URL ou o token do n8n.",
      503,
    );
  }

  let pedido: Pedido;
  try {
    pedido = (await request.json()) as Pedido;
  } catch {
    return recusar("Pedido malformado.", 400);
  }

  const clinicaId = Number(pedido.clinica_id);
  if (!Number.isInteger(clinicaId) || clinicaId <= 0) {
    return recusar("Escolha uma clínica.", 400);
  }

  const falas = Array.isArray(pedido.falas)
    ? pedido.falas
        .map((f) => (typeof f === "string" ? f.trim() : ""))
        .filter((f) => f !== "")
    : [];
  if (falas.length === 0) {
    return recusar("Este cenário não tem nenhuma fala do lead.", 400);
  }
  if (falas.length > MAXIMO_DE_FALAS) {
    return recusar(
      `São no máximo ${MAXIMO_DE_FALAS} falas do lead por rodada.`,
      400,
    );
  }
  if (falas.some((f) => f.length > MAXIMO_DE_CARACTERES)) {
    return recusar(
      `Cada fala pode ter no máximo ${MAXIMO_DE_CARACTERES} caracteres.`,
      400,
    );
  }

  // A clínica sai do banco (ativa, fora dos testes), não só do que a tela mandou.
  const supabase = await criarClienteServidor();
  const { data: clinica, error: erroDaClinica } = await supabase
    .from("clinicas")
    .select("id, ativa")
    .eq("id", clinicaId)
    .not("id", "in", LISTA_DE_CLIENTES_DE_TESTE)
    .maybeSingle();
  if (erroDaClinica) return recusar("Não deu para conferir a clínica.", 500);
  if (!clinica || clinica.ativa !== true) {
    return recusar("Escolha uma clínica ativa.", 400);
  }

  let resposta: Response;
  try {
    resposta = await fetch(URL_DO_N8N, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [CABECALHO_DO_TOKEN]: TOKEN_DO_N8N,
      },
      body: JSON.stringify({ clinica_id: clinicaId, falas }),
      signal: AbortSignal.timeout(LIMITE_DE_ESPERA),
    });
  } catch {
    return recusar(
      "A Helô demorou demais ou o serviço de teste não respondeu. Tente de novo.",
      504,
    );
  }

  if (!resposta.ok) {
    return recusar(
      resposta.status === 404
        ? "O serviço de teste ainda não foi ligado no n8n."
        : `O serviço de teste falhou (HTTP ${resposta.status}). A causa aparece nas execuções do n8n.`,
      502,
    );
  }

  const corpo = (await resposta.json().catch(() => null)) as {
    ok?: boolean;
    clinica_nome?: unknown;
    rodadas?: unknown;
  } | null;
  if (!corpo?.ok || !Array.isArray(corpo.rodadas)) {
    return recusar("O serviço de teste devolveu uma resposta inesperada.", 502);
  }

  // Só o que a tela usa: nada do n8n passa direto para o navegador.
  const rodadas = (corpo.rodadas as RodadaDoN8n[]).map((r) => ({
    indice: Number(r.indice) || 0,
    fala_do_lead: String(r.fala_do_lead ?? ""),
    resposta_da_helo: String(r.resposta_da_helo ?? ""),
    ferramentas: Array.isArray(r.ferramentas_simuladas)
      ? (r.ferramentas_simuladas as { nome?: unknown }[]).map((f) =>
          String(f?.nome ?? ""),
        )
      : [],
  }));

  return NextResponse.json({
    ok: true,
    clinica_nome: String(corpo.clinica_nome ?? ""),
    rodadas,
  });
}
