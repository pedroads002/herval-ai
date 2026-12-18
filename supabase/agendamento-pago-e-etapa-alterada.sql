-- Duas peças aditivas, sem apagar nada (18/12/2026):
--
-- 1) agendamentos.pago — a avaliação foi paga antes (ex.: Pix de R$ 130)?
--    Antes só dava para escrever isso na observação.
-- 2) leads.etapa_alterada_em — quando a etapa mudou pela última vez. Serve ao
--    alerta "lead em Agendamento sem consulta registrada" (workflow n8n
--    "Helô - Alerta de lead em Agendamento sem consulta"): sem esse horário
--    não dá para saber se o lead acabou de entrar na etapa ou está parado.
--    Leads que já existem ficam com a data vazia e NÃO entram no alerta.
--
-- Rollback: alter table public.agendamentos alter column pago set default false;
--   (as colunas novas são inofensivas; para removê-las, peça a revisão do dono.)

alter table public.agendamentos
  add column if not exists pago boolean not null default false;

alter table public.leads
  add column if not exists etapa_alterada_em timestamptz;

create or replace function public.trg_marcar_etapa_alterada()
returns trigger
language plpgsql
as $$
begin
  if new.etapa is distinct from old.etapa then
    new.etapa_alterada_em := now();
  end if;
  return new;
end;
$$;

create or replace trigger trg_leads_etapa_alterada
  before update of etapa on public.leads
  for each row
  execute function public.trg_marcar_etapa_alterada();

-- A consulta da Paula (lead 992) foi paga por Pix.
update public.agendamentos set pago = true where id = 114 and lead_id = 992;
