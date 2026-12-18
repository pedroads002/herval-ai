-- ============================================================================
-- Eventos para a Meta de leads SEM clique de anúncio de WhatsApp ("crm")
-- 18/12/2026. Serve para o quiz e outros caminhos (bio, site, indicação), em que
-- não temos `ctwa_clid`: a Meta liga a pessoa pelo telefone e pelo primeiro
-- nome, ambos criptografados (SHA-256) no momento do envio.
--
-- Como funciona:
--  * A fila `meta_eventos_fila` ganha `origem_evento`: 'whatsapp' (lead com
--    ctwa_clid, como já era) ou 'crm' (lead sem ctwa_clid).
--  * O gatilho `trg_enfileirar_evento_meta` passa a enfileirar também os leads
--    sem clique, quando mudam de etapa (só dali para frente, sem reprocessar
--    o passado). Continua exigindo `clinicas.meta_dataset_id`.
--  * `tipo` guarda a etapa (LeadSubmitted = Agendamento, QualifiedLead =
--    Comparecimento, Purchase = Venda Ganha). O nome do evento enviado à Meta
--    depende da origem: whatsapp -> LeadSubmitted/QualifiedLead/Purchase;
--    crm -> Schedule/Comparecimento/Purchase (feito no workflow do n8n).
--  * Um evento por lead e etapa (`event_id` único), como antes.
--
-- Desfazer: voltar a função `enfileirar_evento_meta()` à versão de
--   supabase/meta-eventos-fila.sql e remover a coluna `origem_evento`.
-- ============================================================================

alter table public.meta_eventos_fila
  add column if not exists origem_evento text not null default 'whatsapp'
  check (origem_evento in ('whatsapp','crm'));

create or replace function public.enfileirar_evento_meta()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text; slug text; ds text; origem text;
begin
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
  origem := case when new.ctwa_clid is not null then 'whatsapp' else 'crm' end;
  if origem = 'crm' and new.telefone is null then return new; end if;
  insert into public.meta_eventos_fila (lead_id, clinica_id, tipo, event_id, origem_evento)
  values (new.id, new.clinica_id, t, new.id::text || '_' || slug, origem)
  on conflict (event_id) do nothing;
  return new;
end $$;
