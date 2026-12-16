"use server";

/**
 * Editar o nome do lead pelo chat do Atendimento.
 *
 * Vale para a equipe Herval (admin), o cliente_admin e o colaborador_crc: a
 * política de UPDATE de `leads` já cobre os três (admin, a própria operação, ou
 * colaborador vinculado à clínica). Esta ação só confere sessão e a liberação
 * da tela de Atendimento — uma ação de servidor é um endereço POST como outro
 * qualquer, e esconder o botão não impede ninguém de chamá-la. O isolamento
 * entre clínicas continua sendo do RLS: o `.select("id")` volta vazio quando o
 * lead não é da clínica de quem pediu.
 *
 * Só o nome muda. Telefone, etapa e procedimento não passam por aqui.
 */

import { revalidatePath } from "next/cache";
import { exigirSessao } from "@/lib/acoes/etapaDoLead";
import { registrarAtividadeDoColaborador } from "@/lib/acoes/auditoriaColaborador";
import {
  carregarAutorizacao,
  TELAS_CONTROLAVEIS,
  telaPermitidaParaColaborador,
} from "@/lib/autorizacao";
import type { ResultadoDoCadastro } from "@/lib/acoes/resultadoDoCadastro";

function recusar(mensagem: string): ResultadoDoCadastro {
  return { ok: false, mensagem, envio: Date.now() };
}

export async function renomearLead(
  leadId: number,
  nome: string,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirSessao();
  if ("erro" in sessao) return recusar(sessao.erro);

  const autorizacao = await carregarAutorizacao();
  if (
    !autorizacao ||
    !telaPermitidaParaColaborador(autorizacao, TELAS_CONTROLAVEIS.ATENDIMENTO)
  ) {
    return recusar("Seu acesso não inclui a tela de Atendimento.");
  }

  if (!Number.isInteger(leadId) || leadId <= 0) {
    return recusar("Não deu para saber qual lead editar.");
  }

  const nomeLimpo = String(nome ?? "").replace(/\s+/g, " ").trim();
  if (nomeLimpo.length < 2) return recusar("Escreva o nome do lead.");
  if (nomeLimpo.length > 120) return recusar("O nome passou de 120 letras.");

  const { data: atual, error: erroDaLeitura } = await sessao.supabase
    .from("leads")
    .select("nome, clinica_id")
    .eq("id", leadId)
    .maybeSingle();

  if (erroDaLeitura) {
    return recusar(`Não deu para conferir o lead: ${erroDaLeitura.message}`);
  }
  if (!atual) {
    return recusar("Esse lead não existe mais, ou não é da sua clínica.");
  }

  // Nada mudou: não grava, não revalida, não polui a auditoria.
  if (atual.nome === nomeLimpo) {
    return { ok: true, mensagem: "Nome salvo.", envio: Date.now() };
  }

  const { data, error } = await sessao.supabase
    .from("leads")
    .update({ nome: nomeLimpo })
    .eq("id", leadId)
    .select("id");

  if (error) return recusar(`Não deu para salvar: ${error.message}`);
  if (!data || data.length === 0) {
    return recusar("Esse lead não existe mais, ou não é da sua clínica.");
  }

  await registrarAtividadeDoColaborador({
    autorizacao,
    clinicaId: atual.clinica_id ?? null,
    tipoAcao: "lead_renomeado",
    tabelaAfetada: "leads",
    registroId: String(leadId),
    detalhe: { nomeAnterior: atual.nome, nomeNovo: nomeLimpo },
  });

  revalidatePath("/atendimento");
  revalidatePath(`/atendimento/${leadId}`);
  revalidatePath("/funil");
  revalidatePath("/pacientes");
  revalidatePath("/agenda");

  return { ok: true, mensagem: "Nome salvo.", envio: Date.now() };
}
