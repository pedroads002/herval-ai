import { NextResponse } from "next/server";
import { carregarAutorizacao, ehCliente, ehHervalAdmin } from "@/lib/autorizacao";
import { carregarPerfil } from "@/lib/perfil";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import {
  IA_PAUSADA,
  QUEM_PAUSOU_SEM_NOME,
  horaDaPausa,
  iaEstaPausada,
} from "@/lib/pausaDaIa";

/**
 * Pausa ou reativa o atendimento da Helô num lead.
 *
 * **Quem assina não vem do formulário**, pelo mesmo motivo da rota de notas: o
 * navegador manda só o lead e o que fazer, e o nome de quem pausou sai da
 * sessão aqui no servidor. É esse nome que aparece no Log, e nome de assinatura
 * que o cliente pode escolher é assinatura que não vale nada.
 *
 * Grava com o cliente da sessão, e não com chave de serviço, para a RLS de
 * `leads` continuar valendo de verdade.
 *
 * Esta rota grava a decisão; quem cala a Helô é o cérebro no n8n — e esse freio
 * existe e já está publicado. O node `Contexto e Travas`, no workflow
 * `Helô - base`, deriva `trava4_ok` de `coalesce(atendimento_ia, '') <> 'pause'` e
 * para a cadeia antes de qualquer resposta sair. Ou seja: o botão que chama esta
 * rota cala a Helô de verdade, e não apenas registra uma intenção.
 *
 * O cuidado que isso cobra: o que significa "pausada" mora nos dois lados, aqui
 * e naquele SQL. Se um mudar sozinho, o painel passa a dizer "pausada" com a
 * Helô respondendo, ou o contrário — e ninguém veria. É por isso que o valor tem
 * um dono só deste lado, em `lib/pausaDaIa.ts`.
 */

type Pedido = { leadId?: unknown; pausar?: unknown };

function recusar(motivo: string, status: number) {
  return NextResponse.json({ gravado: false, motivo }, { status });
}

export async function POST(request: Request) {
  if (!supabaseConfigurado()) {
    return recusar("O Supabase não está configurado neste ambiente.", 503);
  }

  const perfil = await carregarPerfil();
  if (!perfil) {
    return recusar("Sua sessão expirou. Entre de novo para continuar.", 401);
  }

  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) {
    return recusar("Sua sessão expirou. Entre de novo para continuar.", 401);
  }
  // Herval admin pausa/reativa qualquer lead; cliente_admin/cliente_operacional
  // só conseguem de verdade pausar/reativar os leads da própria clínica, porque
  // o UPDATE abaixo roda com o cliente da sessão (RLS de `leads`,
  // `clinica_id = operacao_do_usuario()`) — não é esta checagem que isola por
  // clínica, é a RLS; aqui só decidimos quem pode tentar.
  if (!ehHervalAdmin(autorizacao) && !ehCliente(autorizacao)) {
    return recusar("Você não tem permissão para pausar ou reativar a Helô.", 403);
  }

  let pedido: Pedido;
  try {
    pedido = (await request.json()) as Pedido;
  } catch {
    return recusar("Pedido malformado.", 400);
  }

  const leadId = Number(pedido.leadId);
  if (!Number.isInteger(leadId) || leadId <= 0) {
    return recusar("Lead inválido.", 400);
  }

  // Booleano de verdade, e não "qualquer coisa que pareça sim": um pedido com
  // `pausar: "false"` cairia como verdadeiro num teste de verdade frouxo, e
  // pausaria o atendimento de alguém que pediu o contrário.
  if (typeof pedido.pausar !== "boolean") {
    return recusar("Não deu para saber se é para pausar ou reativar.", 400);
  }
  const pausar = pedido.pausar;

  const supabase = await criarClienteServidor();

  // Reativar limpa o autor e a data de propósito: deixar lá quem pausou na vez
  // anterior faria a tela dizer "pausada por" sobre uma pausa que já terminou.
  const quando = new Date().toISOString();
  const mudanca = pausar
    ? {
        atendimento_ia: IA_PAUSADA,
        ia_pausada_em: quando,
        ia_pausada_por: perfil.nomeCompleto,
      }
    : { atendimento_ia: null, ia_pausada_em: null, ia_pausada_por: null };

  const { data: gravado, error } = await supabase
    .from("leads")
    .update(mudanca)
    .eq("id", leadId)
    .select("atendimento_ia, ia_pausada_em, ia_pausada_por")
    .maybeSingle();

  if (error) {
    return recusar(`Não deu para gravar: ${error.message}`, 422);
  }

  // Zero linhas com `error` nulo é o caso perigoso deste update: a RLS ou um id
  // inexistente devolvem sucesso sem ter mudado nada. Sem esta conferência o
  // botão trocaria de estado na tela e o banco continuaria como estava.
  if (!gravado) {
    return recusar(
      "Este lead não foi encontrado no banco, então não há o que pausar.",
      404,
    );
  }

  const pausada = iaEstaPausada(gravado.atendimento_ia);

  return NextResponse.json({
    gravado: true,
    iaPausada: pausada,
    pausa:
      pausada && gravado.ia_pausada_em
        ? {
            por: (gravado.ia_pausada_por ?? "").trim() || QUEM_PAUSOU_SEM_NOME,
            minutosAtras: 0,
            horas: horaDaPausa(gravado.ia_pausada_em),
          }
        : null,
  });
}
