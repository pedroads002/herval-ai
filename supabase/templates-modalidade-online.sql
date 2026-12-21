-- Mensagens automáticas por modalidade (21/12/2026). Aditivo: nenhuma regra
-- antiga é removida.
--
-- templates.modalidade: 'Presencial' (padrão) ou 'Online'. Todo modelo que já
-- existe fica Presencial.
--
-- A regra antiga "só um modelo ligado por clínica e tipo de mensagem"
-- (templates_ativo_unico_por_categoria, onde ativo e unico_ativo) continua
-- valendo para os modelos Presenciais. Os Online saem dela (unico_ativo = false)
-- e ganham a regra própria: só um Online ligado por clínica e tipo.
--
-- Os 3 modelos online do Dr. Gustavo (clínica 40), escritos pela equipe dele,
-- ficam marcados como Online e ligados: confirmação (49), lembrete 24h (50) e
-- lembrete 2h (51). Nenhum modelo da clínica 39 é alterado.
--
-- Rollback: desligar os modelos 49, 50 e 51 (ativo = false). O campo novo é
-- inofensivo.

alter table public.templates
  add column if not exists modalidade text not null default 'Presencial';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'templates_modalidade_valida'
  ) then
    alter table public.templates
      add constraint templates_modalidade_valida
      check (modalidade in ('Presencial', 'Online'));
  end if;
end;
$$;

update public.templates
   set modalidade = 'Online', unico_ativo = false
 where id in (49, 50, 51) and clinica_id = 40;

create unique index if not exists templates_ativo_unico_online
  on public.templates (clinica_id, categoria_id)
  where (ativo and modalidade = 'Online');

create or replace function public.trg_template_unico_ativo()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  -- Só o modelo Presencial entra na regra antiga; o Online tem a dele.
  new.unico_ativo := coalesce(
    (select c.sistema from public.template_categorias c where c.id = new.categoria_id),
    true
  ) and new.modalidade = 'Presencial';
  return new;
end;
$function$;

create or replace trigger trg_template_unico_ativo
  before insert or update of categoria_id, modalidade on public.templates
  for each row execute function public.trg_template_unico_ativo();

update public.templates set ativo = true
 where id in (49, 50, 51) and clinica_id = 40;
