-- ETAPA 2 da proteção da agenda — trava em MODO SOMBRA (só observa e registra).
-- STATUS: PREPARADO, NÃO APLICADO. Aplicar só com aprovação explícita do dono.
--
-- O que faz: a cada consulta criada ou com data/hora/status alterado, confere o
-- horário com public.agenda_horario_valido(). Se for inválido, grava uma linha em
-- public.agenda_violacoes_sombra. NUNCA bloqueia, altera ou apaga consulta, e
-- qualquer erro interno é engolido (a consulta é salva do mesmo jeito).
--
-- Clínica 39 (Dr. Geronimo): o gatilho dispara nas gravações dela, mas só LÊ e
-- anota na tabela de registro. Nenhuma linha de agendamentos/leads/clinicas é tocada.

-- 1) Tabela de registro (RLS ligado, sem policy: só service_role/n8n e o próprio gatilho)
create table if not exists public.agenda_violacoes_sombra (
  id             bigint generated always as identity primary key,
  agendamento_id bigint  not null,
  clinica_id     integer,
  lead_id        integer,
  data_consulta  date    not null,
  hora_consulta  time    not null,
  duracao_min    integer not null,
  motivo         text    not null,
  operacao       text    not null,          -- INSERT | UPDATE
  quem           text,                      -- current_user da gravação (papel do banco)
  registrado_em  timestamptz not null default now()
);

-- Mesma violação (mesma consulta, mesmo horário, mesmo motivo) não se repete.
create unique index if not exists agenda_violacoes_sombra_uk
  on public.agenda_violacoes_sombra (agendamento_id, data_consulta, hora_consulta, motivo);

alter table public.agenda_violacoes_sombra enable row level security;
revoke all on public.agenda_violacoes_sombra from public, anon, authenticated;

-- 2) Função do gatilho. SECURITY DEFINER porque quem grava a consulta (painel)
--    não tem acesso à tabela de registro. search_path fixo.
create or replace function public.trg_agenda_sombra()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clinica integer;
  v_dur     integer;
  v_motivo  text;
begin
  begin
    select l.clinica_id into v_clinica from public.leads l where l.id = new.lead_id;
    if v_clinica is null then
      return new;
    end if;

    v_dur := coalesce(
      (select e.duracao_minutos from public.especialidades e where e.id = new.especialidade_id),
      (select min(e2.duracao_minutos)
         from public.clinica_especialidades ce
         join public.especialidades e2 on e2.id = ce.especialidade_id
        where ce.clinica_id = v_clinica),
      60);

    v_motivo := public.agenda_horario_valido(
      v_clinica,
      (new.data_consulta + new.hora_consulta) at time zone 'America/Sao_Paulo',
      v_dur);

    if v_motivo is not null then
      insert into public.agenda_violacoes_sombra
        (agendamento_id, clinica_id, lead_id, data_consulta, hora_consulta,
         duracao_min, motivo, operacao, quem)
      values
        (new.id, v_clinica, new.lead_id, new.data_consulta, new.hora_consulta,
         v_dur, v_motivo, tg_op, current_user)
      on conflict do nothing;
    end if;
  exception when others then
    -- Modo sombra: jamais atrapalhar a gravação da consulta.
    null;
  end;
  return new;
end;
$$;

revoke all on function public.trg_agenda_sombra() from public, anon, authenticated;

-- 3) Gatilho. AFTER (não altera a linha) e só quando a consulta está "Agendada"
--    com hora definida.
drop trigger if exists trg_agenda_sombra on public.agendamentos;
create trigger trg_agenda_sombra
  after insert or update of data_consulta, hora_consulta, status
  on public.agendamentos
  for each row
  when (new.status = 'Agendada' and new.hora_consulta is not null)
  execute function public.trg_agenda_sombra();

-- ---------------------------------------------------------------------------
-- DESFAZER (remove tudo; a tabela de registro fica para consulta):
--   drop trigger if exists trg_agenda_sombra on public.agendamentos;
--   drop function if exists public.trg_agenda_sombra();
-- Para apagar também o registro: drop table public.agenda_violacoes_sombra;
--
-- LER O REGISTRO (após 48h):
--   select motivo, count(*), min(registrado_em), max(registrado_em)
--     from public.agenda_violacoes_sombra group by motivo;
