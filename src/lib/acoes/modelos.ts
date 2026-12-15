"use server";

/**
 * A lista de modelos do botão "Modelos" do chat: os templates ativos da clínica
 * do lead, com a prévia pronta.
 *
 * Só leitura. Quem manda o modelo é `/api/crc/enviar-template`, que confere de
 * novo, do zero, quem pede e de quem é o lead: esta lista só orienta a tela.
 */

import { carregarAutorizacao } from "@/lib/autorizacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { podeFalarPeloLead } from "@/lib/podeFalarPeloLead";
import { lerModelosDoLead } from "@/lib/dados/modelosDoChat";
import type { ModelosDoLead } from "@/lib/modelosDoChat";

function sem(falha: string): ModelosDoLead {
  return { modelos: [], primeiroNome: "", consulta: null, falha };
}

export async function listarModelosDoLead(
  leadId: number,
): Promise<ModelosDoLead> {
  if (!supabaseConfigurado()) {
    return sem("O Supabase não está configurado neste ambiente.");
  }
  if (!Number.isInteger(leadId) || leadId <= 0) return sem("Lead inválido.");

  const autorizacao = await carregarAutorizacao();
  if (!autorizacao || !autorizacao.autorizado) {
    return sem("Sua sessão expirou. Entre de novo.");
  }

  // Mesma tranca do envio: lead de outra operação responde igual a lead que
  // não existe.
  if (!(await podeFalarPeloLead(autorizacao, leadId))) {
    return sem("Este lead não está disponível.");
  }

  const leitura = await lerModelosDoLead(await criarClienteServidor(), leadId);
  return {
    modelos: leitura.modelos,
    primeiroNome: leitura.primeiroNome,
    consulta: leitura.consulta,
    falha: leitura.falha,
  };
}
