-- Fonte única da regra de agenda (aplicada em produção em 15/12/2026,
-- migration `agenda_horario_valido`).
--
-- Devolve null quando o horário é válido, ou o motivo da recusa:
--   dia_sem_atendimento · fora_do_horario · intervalo · dia_fechado
-- Lê clinicas.agenda_* e o espelho agenda_ocupados. Clínica sem regra de agenda
-- cadastrada devolve null (nada a validar), então não afeta as demais.
--
-- Hoje só o detector "Helô - Alerta de consulta fora da regra da agenda" a
-- chama. A trava no banco e o uso pela Helô e pelo painel vêm nas próximas etapas.

create or replace function public.agenda_horario_valido(
  p_clinica_id integer,
  p_inicio timestamptz,
  p_duracao_min integer
) returns text
language plpgsql
stable
set search_path = public
as $$
declare
  c record;
  v_ini timestamp := p_inicio at time zone 'America/Sao_Paulo';
  v_fim timestamp := (p_inicio + make_interval(mins => p_duracao_min)) at time zone 'America/Sao_Paulo';
  v_dia date := (p_inicio at time zone 'America/Sao_Paulo')::date;
begin
  select agenda_dias_semana, agenda_hora_inicio, agenda_hora_fim,
         agenda_intervalo_inicio, agenda_intervalo_fim
    into c
    from public.clinicas
   where id = p_clinica_id;

  if not found then
    return null;
  end if;

  if c.agenda_dias_semana is null
     or cardinality(c.agenda_dias_semana) = 0
     or c.agenda_hora_inicio is null
     or c.agenda_hora_fim is null then
    return null;
  end if;

  if v_ini::date <> v_fim::date then
    return 'fora_do_horario';
  end if;

  if not (extract(isodow from v_ini)::smallint = any (c.agenda_dias_semana)) then
    return 'dia_sem_atendimento';
  end if;

  if v_ini::time < c.agenda_hora_inicio or v_fim::time > c.agenda_hora_fim then
    return 'fora_do_horario';
  end if;

  if c.agenda_intervalo_inicio is not null
     and c.agenda_intervalo_fim is not null
     and v_ini::time < c.agenda_intervalo_fim
     and v_fim::time > c.agenda_intervalo_inicio then
    return 'intervalo';
  end if;

  -- Dia fechado = bloqueio de 6h ou mais, ou título de fechamento. Mesmo critério
  -- do fluxo "Helô - Agenda (Google Calendar)" (HORAS_DE_BLOQUEIO = 6).
  if exists (
    select 1
      from public.agenda_ocupados o
     where o.clinica_id = p_clinica_id
       and o.inicio < ((v_dia + 1)::timestamp at time zone 'America/Sao_Paulo')
       and o.fim    > (v_dia::timestamp at time zone 'America/Sao_Paulo')
       and (
         extract(epoch from (o.fim - o.inicio)) / 3600 >= 6
         or o.titulo ~* 'fechad|feriado|recesso'
       )
  ) then
    return 'dia_fechado';
  end if;

  return null;
end;
$$;

revoke all on function public.agenda_horario_valido(integer, timestamptz, integer) from public, anon;
grant execute on function public.agenda_horario_valido(integer, timestamptz, integer) to authenticated, service_role;

comment on function public.agenda_horario_valido(integer, timestamptz, integer) is
  'Fonte única da regra de agenda: devolve null se o horário é válido, ou o motivo (dia_sem_atendimento, fora_do_horario, intervalo, dia_fechado). Usa clinicas.agenda_* e o espelho agenda_ocupados.';
