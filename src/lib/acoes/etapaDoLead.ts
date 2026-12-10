/**
 * A mudança de etapa do lead, num lugar só.
 *
 * Duas telas movem o mesmo lead: a Agenda move sozinha, pelo desfecho da
 * consulta (compareceu avança, faltou volta para remarcação), e o Funil move à
 * mão, pelo menu do card. Enquanto isso morava dentro de `acoes/agenda.ts`, a
 * segunda tela teria que repetir a gravação da etapa, o registro no histórico e
 * a limpeza do motivo da perda — e regra repetida é regra que passa a valer só
 * onde alguém lembrou de repetir.
 *
 * Mora fora de um arquivo `"use server"` pelo mesmo motivo de
 * `expedienteDaConsulta.ts`: ali só função assíncrona pode ser exportada, e todo
 * export vira endereço chamável de fora. Aqui há tipo e constante, e nada disto
 * deve virar endpoint — quem expõe são os arquivos de ação que importam daqui.
 *
 * Roda apenas no servidor.
 */

import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { carregarPerfil } from "@/lib/perfil";
import { registrarAtividadeDoColaborador } from "@/lib/acoes/auditoriaColaborador";
import type { Autorizacao } from "@/lib/autorizacao";
import {
  ETAPA_COMPARECEU,
  ETAPA_GANHA,
  ETAPA_PERDIDA,
  type EtapaFunil,
  type MotivoPerda,
} from "@/data/leads";

type ClienteDoServidor = Awaited<ReturnType<typeof criarClienteServidor>>;

export type Sessao = {
  supabase: ClienteDoServidor;
  usuarioId: string;
  usuarioNome: string;
};

/**
 * Sessão mais nome de quem está logado. O nome vem junto porque toda mudança de
 * etapa é assinada, e a política do banco exige que a assinatura seja a de quem
 * está gravando.
 *
 * A conferência de sessão precisa estar dentro da ação, e não só no proxy: uma
 * ação de servidor é um endereço POST como outro qualquer, e o proxy protege a
 * *tela*.
 */
export async function exigirSessao(): Promise<{ erro: string } | Sessao> {
  if (!supabaseConfigurado()) {
    return { erro: "O Supabase não está configurado neste ambiente." };
  }

  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    return { erro: "Sua sessão expirou. Entre de novo para gravar." };
  }

  const perfil = await carregarPerfil();

  return {
    supabase,
    usuarioId: data.user.id,
    usuarioNome: perfil?.nomeCompleto || data.user.email || "Equipe",
  };
}

/**
 * Move o lead de etapa e registra quem moveu.
 *
 * Devolve um aviso em português quando algo não pôde ser gravado, e `null`
 * quando deu tudo certo — nunca lança. Quem chama daqui da Agenda já gravou a
 * consulta antes, e dizer "não deu para marcar" depois de marcar seria mentira.
 *
 * O motivo da perda entra e sai junto com a etapa: só "Venda Perdida" guarda
 * motivo, e sair dela limpa o campo. Sem essa limpeza o lead que voltou a ser
 * atendido continuaria carregando o selo preto de perdido pelo funil inteiro.
 *
 * `autorizacaoDoAtor` é opcional e serve só para a auditoria: quando quem
 * chama é um `colaborador_crc` (Funil ou Agenda), a mudança de etapa também
 * vira linha em `colaborador_atividades` — ver `auditoriaColaborador.ts`.
 * Para os outros papéis, ou quando quem chama não passa este argumento, nada
 * é gravado lá; `lead_etapa_eventos`, que já assina todo mundo, continua
 * sendo o histórico de verdade.
 */
export async function moverEtapaDoLead(
  sessao: Sessao,
  leadId: number,
  destino: EtapaFunil,
  motivoPerda: MotivoPerda | null = null,
  autorizacaoDoAtor?: Autorizacao | null,
): Promise<string | null> {
  const { data: lead, error: erroDaLeitura } = await sessao.supabase
    .from("leads")
    .select("etapa, motivo_perda, clinica_id")
    .eq("id", leadId)
    .maybeSingle();

  if (erroDaLeitura || !lead) {
    return "A etapa do lead no Funil não foi atualizada.";
  }

  const motivoNovo = destino === ETAPA_PERDIDA ? motivoPerda : null;

  // Nada mudou: nem a etapa, nem o motivo. Gravar aqui só sujaria o histórico
  // com uma linha que não conta nenhuma mudança.
  if (lead.etapa === destino && (lead.motivo_perda ?? null) === motivoNovo) {
    return null;
  }

  const { error: erroDaEtapa } = await sessao.supabase
    .from("leads")
    .update({ etapa: destino, motivo_perda: motivoNovo })
    .eq("id", leadId);

  if (erroDaEtapa) {
    return `A etapa do lead no Funil continua em "${lead.etapa}": ${erroDaEtapa.message}`;
  }

  // Etapa igual e motivo diferente é correção de motivo, não movimento: não
  // vira linha de histórico, que é um registro de "saiu de onde e foi para
  // onde".
  if (lead.etapa === destino) return null;

  const { error: erroDoHistorico } = await sessao.supabase
    .from("lead_etapa_eventos")
    .insert({
      lead_id: leadId,
      de_etapa: lead.etapa,
      para_etapa: destino,
      autor_id: sessao.usuarioId,
      autor_nome: sessao.usuarioNome,
    });

  // A etapa mudou e o histórico não registrou. Vale avisar, porque quem for
  // conferir depois vai ver uma etapa que ninguém aparentemente mudou.
  if (erroDoHistorico) {
    return `O lead foi para "${destino}", mas a mudança não entrou no histórico.`;
  }

  await registrarAtividadeDoColaborador({
    autorizacao: autorizacaoDoAtor,
    clinicaId: lead.clinica_id,
    tipoAcao: "etapa_alterada",
    tabelaAfetada: "leads",
    registroId: String(leadId),
    detalhe: { de: lead.etapa, para: destino, motivoPerda: motivoNovo },
  });

  return null;
}

/**
 * Uma vez aqui, só o Funil à mão tira o lead dali — nenhuma ação automática
 * da Agenda deve fazer isso sozinha. "Comparecimento" e "Venda Ganha" são o
 * fim da linha de quem veio; "Venda Perdida" é quem já foi descartado, sem
 * potencial de conversão. Dali em diante o único destino que resta de
 * verdade é "Venda Ganha" (fechou o procedimento depois de comparecer), e
 * isso é decisão de quem mexe no Funil, não consequência automática de uma
 * consulta marcada ou remarcada sozinha.
 */
const ETAPAS_SEM_VOLTA_AUTOMATICA: EtapaFunil[] = [
  ETAPA_COMPARECEU,
  ETAPA_GANHA,
  ETAPA_PERDIDA,
];

/**
 * Mesma coisa que `moverEtapaDoLead`, só que para quem vem da Agenda — marcar
 * consulta, remarcar, registrar desfecho. Essas movimentações são
 * automáticas, consequência do que aconteceu na Agenda, não uma decisão de
 * quem está olhando o Funil. Por isso, diferente do Funil (onde mover
 * continua livre, de propósito — é o próprio CRC decidindo), aqui existe a
 * trava: uma vez que o lead chegou em "Comparecimento", "Venda Ganha" ou
 * "Venda Perdida", nada que vier automaticamente da Agenda deve tirá-lo de
 * lá. O vaivém Agendamento ⇄ Reagendamento continua livre, exatamente como
 * sempre foi — só essas três etapas ficam fora do alcance do automático.
 */
export async function moverEtapaPelaAgenda(
  sessao: Sessao,
  leadId: number,
  destino: EtapaFunil,
  autorizacaoDoAtor?: Autorizacao | null,
): Promise<string | null> {
  const { data: lead, error: erroDaLeitura } = await sessao.supabase
    .from("leads")
    .select("etapa")
    .eq("id", leadId)
    .maybeSingle();

  // A leitura falhou ou o lead sumiu: não decide nada aqui, deixa
  // `moverEtapaDoLead` tentar de novo e devolver o aviso certo — evita
  // duplicar a mesma mensagem de erro em dois lugares.
  if (erroDaLeitura || !lead) {
    return moverEtapaDoLead(sessao, leadId, destino, null, autorizacaoDoAtor);
  }

  if (ETAPAS_SEM_VOLTA_AUTOMATICA.includes(lead.etapa as EtapaFunil)) {
    return null;
  }

  return moverEtapaDoLead(sessao, leadId, destino, null, autorizacaoDoAtor);
}
