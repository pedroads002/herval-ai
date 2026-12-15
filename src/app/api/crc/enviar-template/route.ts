import { NextResponse } from "next/server";
import { carregarAutorizacao, ehColaboradorCrc } from "@/lib/autorizacao";
import { carregarPerfil } from "@/lib/perfil";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { podeFalarPeloLead } from "@/lib/podeFalarPeloLead";
import { lerModelosDoLead } from "@/lib/dados/modelosDoChat";
import { registrarAtividadeDoColaborador } from "@/lib/acoes/auditoriaColaborador";

/**
 * O envio de um MODELO (template) pelo chat: a pessoa escolhe um template
 * ativo da clínica do lead e ele sai, mensagem por mensagem, para o WhatsApp.
 *
 * Mesmo desenho do envio manual (`/api/crc/enviar`): esta rota não fala com a
 * Evolution, chama um webhook do n8n, que guarda a credencial. E as mesmas
 * três coisas que o navegador NÃO decide:
 *
 * - **Para quem vai**: o telefone e a instância saem do banco, no n8n.
 * - **Quem está falando**: o autor sai da sessão, no servidor.
 * - **Qual conteúdo**: do navegador vem só o `templateId`. O texto, a mídia e a
 *   ordem são lidos do banco com a sessão de quem pediu; um modelo de outra
 *   clínica, desligado ou sem mensagem é recusado aqui e conferido de novo no
 *   n8n.
 *
 * O n8n responde assim que valida e continua enviando em segundo plano (há
 * esperas entre as mensagens); as mensagens aparecem na conversa conforme
 * saem. Esperas longas do template (minutos, horas) são encurtadas no envio
 * manual: a pessoa está olhando a conversa.
 */

const URL_DO_N8N =
  process.env.N8N_ENVIO_TEMPLATE_URL ??
  (process.env.N8N_ENVIO_URL ?? "").replace(/\/crc\/enviar\/?$/, "/crc/enviar-template");
const TOKEN_DO_N8N = process.env.N8N_ENVIO_TOKEN ?? "";
const CABECALHO_DO_TOKEN = process.env.N8N_ENVIO_HEADER ?? "x-helo-token";

const LIMITE_DE_ESPERA = 20_000;

function recusar(motivo: string, status: number) {
  return NextResponse.json({ enviada: false, motivo }, { status });
}

export async function POST(request: Request) {
  const perfil = await carregarPerfil();
  const autorizacao = await carregarAutorizacao();
  if (!perfil || !autorizacao) {
    return recusar("Sua sessão expirou. Entre de novo para enviar.", 401);
  }
  if (!autorizacao.autorizado) {
    return recusar("Você não tem permissão para enviar mensagens.", 403);
  }
  if (!URL_DO_N8N || !TOKEN_DO_N8N || !URL_DO_N8N.endsWith("/crc/enviar-template")) {
    return recusar(
      "O envio de modelos não está configurado neste ambiente. Falta N8N_ENVIO_TEMPLATE_URL ou N8N_ENVIO_URL e N8N_ENVIO_TOKEN.",
      503,
    );
  }

  let pedido: { leadId?: unknown; templateId?: unknown };
  try {
    pedido = (await request.json()) as typeof pedido;
  } catch {
    return recusar("Pedido malformado.", 400);
  }

  const leadId = Number(pedido.leadId);
  const templateId = Number(pedido.templateId);
  if (!Number.isInteger(leadId) || leadId <= 0) {
    return recusar("Lead inválido.", 400);
  }
  if (!Number.isInteger(templateId) || templateId <= 0) {
    return recusar("Modelo inválido.", 400);
  }

  // De quem é esta conversa. Lead inexistente e lead de outra operação devolvem
  // a MESMA resposta, para não dar para varrer `leadId`.
  if (!(await podeFalarPeloLead(autorizacao, leadId))) {
    return recusar("Este lead não está disponível para envio.", 404);
  }

  const supabase = await criarClienteServidor();
  const leitura = await lerModelosDoLead(supabase, leadId);
  if (leitura.falha || !leitura.lead) {
    return recusar(leitura.falha ?? "Este lead não está disponível.", 422);
  }

  const modelo = leitura.modelos.find((m) => m.id === templateId);
  if (!modelo) {
    return recusar("Este modelo não está disponível para este lead.", 404);
  }

  if (leitura.lead.telefone.replace(/\D/g, "") === "") {
    return recusar("Lead sem telefone: não há para onde enviar.", 400);
  }

  if (modelo.usaDataEHorario && leitura.consulta === null) {
    return recusar(
      "Este modelo usa a data e o horário da consulta, e este lead não tem consulta marcada.",
      422,
    );
  }

  const { data: clinica } = await supabase
    .from("clinicas")
    .select("instancia_whatsapp")
    .eq("id", leitura.lead.clinicaId)
    .maybeSingle();
  if (!String(clinica?.instancia_whatsapp ?? "").trim()) {
    return recusar(
      "A clínica deste lead não tem WhatsApp conectado.",
      422,
    );
  }

  let resposta: Response;
  try {
    resposta = await fetch(URL_DO_N8N, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [CABECALHO_DO_TOKEN]: TOKEN_DO_N8N,
      },
      body: JSON.stringify({
        leadId,
        templateId,
        autor: perfil.nomeCompleto,
        primeiroNome: leitura.primeiroNome,
        dataEHorario: leitura.consulta ?? "",
      }),
      signal: AbortSignal.timeout(LIMITE_DE_ESPERA),
    });
  } catch {
    return recusar(
      "Não deu para falar com o serviço de envio. Confira no WhatsApp antes de reenviar.",
      502,
    );
  }

  if (!resposta.ok) {
    return recusar(`O serviço de envio recusou (HTTP ${resposta.status}).`, 502);
  }

  const resultado = (await resposta.json().catch(() => null)) as {
    enviada?: boolean;
    motivo?: string;
  } | null;
  if (!resultado?.enviada) {
    return recusar(resultado?.motivo ?? "O modelo não foi enviado.", 422);
  }

  if (ehColaboradorCrc(autorizacao)) {
    await registrarAtividadeDoColaborador({
      autorizacao,
      clinicaId: autorizacao.operacaoId,
      tipoAcao: "mensagem_enviada",
      tabelaAfetada: "mensagens",
      registroId: String(leadId),
      detalhe: { tipo: "modelo", templateId },
    });
  }

  return NextResponse.json({
    enviada: true,
    autor: perfil.nomeCompleto,
    mensagens: modelo.mensagens.length,
  });
}
