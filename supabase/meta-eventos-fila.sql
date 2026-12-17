-- ============================================================================
-- Fila de eventos para a Meta (API de Conversões) — fase 2 do rastreamento
-- 17/12/2026. Só entram leads que vieram de anúncio (leads.ctwa_clid) e cuja
-- clínica tenha `meta_dataset_id` configurado.
--
-- Etapa do lead -> evento:  Agendamento -> LeadSubmitted
--                           Comparecimento -> QualifiedLead
--                           Venda Ganha -> Purchase (valor lido de `vendas` no envio)
-- Um evento por lead e etapa: `event_id` é único ("<lead>_<etapa>"), então
-- reagendar ou voltar a etapa não reenvia.
-- O envio é feito pelo workflow do n8n "Helô - Meta eventos (CAPI)", que lê as
-- linhas 'pendente', envia, e marca 'enviado' ou conta a tentativa/erro.
--
-- Desfazer: remover o gatilho trg_enfileirar_evento_meta e a função
--   enfileirar_evento_meta(), apagar a tabela meta_eventos_fila e as colunas
--   meta_dataset_id e meta_page_id de clinicas.
-- ============================================================================

alter table public.clinicas
  add column if not exists meta_dataset_id text,
  add column if not exists meta_page_id text;

comment on column public.clinicas.meta_dataset_id is
  'Id do conjunto de dados (dataset) da Meta que recebe os eventos de conversao. Nulo = clinica nao envia eventos.';
comment on column public.clinicas.meta_page_id is
  'Id da Pagina do Facebook vinculada ao conjunto de dados.';

create table if not exists public.meta_eventos_fila (
  id bigserial primary key,
  lead_id integer not null references public.leads(id) on delete cascade,
  clinica_id integer not null,
  tipo text not null check (tipo in ('LeadSubmitted','QualifiedLead','Purchase')),
  event_id text not null unique,
  event_time timestamptz not null default now(),
  status text not null default 'pendente'
    check (status in ('pendente','enviado','erro','expirado')),
  tentativas integer not null default 0,
  ultimo_erro text,
  resposta jsonb,
  enviado_em timestamptz,
  criado_em timestamptz not null default now()
);

create index if not exists meta_eventos_fila_status_idx
  on public.meta_eventos_fila (status, criado_em);

alter table public.meta_eventos_fila enable row level security;
revoke all on public.meta_eventos_fila from anon, authenticated;

create or replace function public.enfileirar_evento_meta()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text; slug text; ds text;
begin
  if new.ctwa_clid is null then return new; end if;
  select case new.etapa when 'Agendamento' then 'LeadSubmitted'
                        when 'Comparecimento' then 'QualifiedLead'
                        when 'Venda Ganha' then 'Purchase' end,
         case new.etapa when 'Agendamento' then 'agendamento'
                        when 'Comparecimento' then 'comparecimento'
                        when 'Venda Ganha' then 'venda_ganha' end
    into t, slug;
  if t is null then return new; end if;
  select meta_dataset_id into ds from public.clinicas where id = new.clinica_id;
  if ds is null then return new; end if;
  insert into public.meta_eventos_fila (lead_id, clinica_id, tipo, event_id)
  values (new.id, new.clinica_id, t, new.id::text || '_' || slug)
  on conflict (event_id) do nothing;
  return new;
end $$;

create or replace trigger trg_enfileirar_evento_meta
  after update of etapa on public.leads
  for each row when (old.etapa is distinct from new.etapa)
  execute function public.enfileirar_evento_meta();
