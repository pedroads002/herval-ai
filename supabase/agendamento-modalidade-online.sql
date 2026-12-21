-- Consulta online (21/12/2026). Aditivo: nada é apagado e toda consulta que já
-- existe fica "Presencial".
--
-- agendamentos.modalidade: 'Presencial' (padrão) ou 'Online'. Sem link de
-- reunião de propósito: cada clínica combina com o paciente como será a chamada
-- (Meet, Zoom, vídeo do WhatsApp...).
--
-- Trava no banco: consulta Online só é aceita quando o cadastro da clínica do
-- lead diz tipo_avaliacao 'Online' ou 'Ambas'. Clínica 'Presencial' (ex.: 39,
-- Dr. Geronimo) nunca grava consulta online, nem por engano.
--
-- Rollback: alter table public.agendamentos alter column modalidade set default 'Presencial';
--   e desligar a trava com: alter table public.agendamentos disable trigger trg_agenda_modalidade;

alter table public.agendamentos
  add column if not exists modalidade text not null default 'Presencial';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'agendamentos_modalidade_valida'
  ) then
    alter table public.agendamentos
      add constraint agendamentos_modalidade_valida
      check (modalidade in ('Presencial', 'Online'));
  end if;
end;
$$;

create or replace function public.trg_conferir_modalidade()
returns trigger
language plpgsql
as $$
declare
  v_tipo text;
begin
  if new.modalidade = 'Online' then
    select c.tipo_avaliacao into v_tipo
      from public.leads l
      join public.clinicas c on c.id = l.clinica_id
     where l.id = new.lead_id;
    if v_tipo is distinct from 'Online' and v_tipo is distinct from 'Ambas' then
      raise exception 'Esta clínica não atende consulta online.'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger trg_agenda_modalidade
  before insert or update of modalidade on public.agendamentos
  for each row
  execute function public.trg_conferir_modalidade();
