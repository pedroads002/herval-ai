/**
 * A régua única da agenda: o horário escolhido respeita os dias, o expediente,
 * o almoço e os dias fechados (Google Agenda) da CLÍNICA.
 *
 * A regra mora no banco (`public.agenda_horario_valido`) e é a mesma que a Helô
 * e o detector usam. Antes, o painel só conferia o expediente do profissional,
 * e era por aí que passava consulta em dia fechado ou no almoço.
 *
 * Fica fora do arquivo `"use server"` pelo mesmo motivo de
 * `expedienteDaConsulta.ts`: lá só cabem funções assíncronas exportadas.
 */

import type { ConsultaGravavel } from "@/lib/acoes/consultaDoFormulario";
import { criarClienteServidor } from "@/lib/supabase/servidor";

type ClienteDoServidor = Awaited<ReturnType<typeof criarClienteServidor>>;

/** Texto para a pessoa que está marcando, por motivo devolvido pelo banco. */
const MOTIVOS: Record<string, string> = {
  dia_sem_atendimento:
    "A clínica não atende nesse dia da semana. Escolha outro dia.",
  fora_do_horario:
    "Esse horário está fora do expediente da clínica, ou a consulta não cabe antes do fim do expediente. Escolha outro horário.",
  intervalo:
    "Esse horário cai no intervalo de almoço da clínica. Escolha outro horário.",
  dia_fechado:
    "A agenda da clínica está fechada nesse dia (feriado, recesso ou bloqueio no Google Agenda). Escolha outro dia.",
};

/**
 * Devolve o motivo da recusa, em português, ou nulo quando o horário vale.
 *
 * Sem hora não há o que conferir: a consulta ainda está "aguardando horário".
 * Se o banco não responder, NÃO deixa passar: marcar sem conferir é o erro que
 * esta função existe para impedir.
 */
export async function conferirRegraDaAgenda(
  supabase: ClienteDoServidor,
  dados: Pick<
    ConsultaGravavel,
    "lead_id" | "especialidade_id" | "data_consulta" | "hora_consulta"
  >,
): Promise<string | null> {
  if (dados.hora_consulta === null) return null;

  const { data: lead, error: erroDoLead } = await supabase
    .from("leads")
    .select("clinica_id")
    .eq("id", dados.lead_id)
    .maybeSingle();

  if (erroDoLead) {
    return `Não deu para conferir a agenda da clínica: ${erroDoLead.message}`;
  }
  if (!lead || lead.clinica_id === null) return null;

  const duracao = await duracaoDaConsulta(
    supabase,
    lead.clinica_id,
    dados.especialidade_id,
  );

  const hora = dados.hora_consulta.slice(0, 5);
  // Mesmo fuso que a Helô e o banco usam para a clínica.
  const inicio = `${dados.data_consulta}T${hora}:00-03:00`;

  const { data: motivo, error } = await supabase.rpc("agenda_horario_valido", {
    p_clinica_id: lead.clinica_id,
    p_inicio: inicio,
    p_duracao_min: duracao,
  });

  if (error) {
    return `Não deu para conferir a agenda da clínica: ${error.message}`;
  }
  if (motivo === null) return null;

  return MOTIVOS[String(motivo)] ?? `Horário fora da regra da agenda (${motivo}).`;
}

/** Duração do procedimento; sem procedimento, a menor da clínica; senão 60. */
async function duracaoDaConsulta(
  supabase: ClienteDoServidor,
  clinicaId: number,
  especialidadeId: number | null,
): Promise<number> {
  if (especialidadeId !== null) {
    const { data } = await supabase
      .from("especialidades")
      .select("duracao_minutos")
      .eq("id", especialidadeId)
      .maybeSingle();
    if (data?.duracao_minutos) return data.duracao_minutos;
  }

  const { data } = await supabase
    .from("clinica_especialidades")
    .select("especialidades(duracao_minutos)")
    .eq("clinica_id", clinicaId);

  const duracoes = (data ?? [])
    .map((linha) => {
      const e = linha.especialidades as
        | { duracao_minutos: number | null }
        | { duracao_minutos: number | null }[]
        | null;
      return Array.isArray(e) ? e[0]?.duracao_minutos : e?.duracao_minutos;
    })
    .filter((n): n is number => typeof n === "number" && n > 0);

  return duracoes.length > 0 ? Math.min(...duracoes) : 60;
}
