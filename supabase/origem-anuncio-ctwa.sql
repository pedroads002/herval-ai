-- ============================================================================
-- Origem do lead por anúncio (ctwaClid) — fase 1 do rastreamento Meta
-- 17/12/2026. Só preenche leads que chegam de anúncio de clique-para-WhatsApp.
--
-- Como funciona:
--  1. O nó "Captura anúncio (teste)" do `Helô - base` grava em
--     `helo_captura_anuncio` só as mensagens que trazem `externalAdReply`
--     (sem miniatura nem payloads grandes).
--  2. Gatilho BEFORE INSERT da captura extrai ctwa_clid, ad_id e título.
--  3. Gatilho AFTER INSERT da captura preenche o lead, se ele já existir
--     (criado nos últimos 10 min).
--  4. Gatilho BEFORE INSERT em `leads` preenche o lead novo, se a captura
--     chegou antes dele (últimos 10 min).
--  Nunca sobrescreve: só atua se `leads.ctwa_clid` estiver vazio.
--  Casa clínica pela instância (`clinicas.instancia_whatsapp`) e telefone
--  pelos 8 últimos dígitos.
--  Preenche: ctwa_clid, anuncio_id, ad_headline, primeiro_contato_em e
--  canal_aquisicao = 'Meta Ads'. NÃO mexe em `origem` (a trava "Só marketing"
--  da Helô lê essa coluna).
--
-- Desfazer: remover os 3 gatilhos (trg_captura_extrai, trg_captura_aplica_lead,
--   trg_lead_recebe_anuncio), as 3 funções e as colunas novas; passo a passo em docs/PROGRESSO.md.
-- ============================================================================

alter table public.leads
  add column if not exists ctwa_clid text,
  add column if not exists ad_headline text,
  add column if not exists primeiro_contato_em timestamptz;

comment on column public.leads.ctwa_clid is
  'Id do clique no anuncio de WhatsApp (referral.ctwa_clid). Gravado so na primeira mensagem; nunca sobrescrito.';
comment on column public.leads.ad_headline is
  'Titulo do anuncio que trouxe o lead. Nulo quando nao veio de anuncio.';
comment on column public.leads.primeiro_contato_em is
  'Quando a primeira mensagem vinda de anuncio foi recebida.';

alter table public.helo_captura_anuncio
  add column if not exists ctwa_clid text,
  add column if not exists ad_id text,
  add column if not exists ad_headline text;

create index if not exists helo_captura_anuncio_jid_idx
  on public.helo_captura_anuncio (remote_jid, criado_em desc);

create or replace function public.captura_extrai()
returns trigger language plpgsql as $$
declare ad jsonb := new.contexto->'data_contextInfo'->'externalAdReply';
begin
  if jsonb_typeof(ad) = 'object' then
    new.ctwa_clid   := nullif(ad->>'ctwaClid','');
    new.ad_id       := nullif(ad->>'sourceId','');
    new.ad_headline := nullif(ad->>'title','');
  end if;
  return new;
end $$;

create or replace function public.captura_aplica_lead()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.ctwa_clid is null then return new; end if;
  update public.leads l
     set ctwa_clid = new.ctwa_clid,
         anuncio_id = coalesce(l.anuncio_id, new.ad_id),
         ad_headline = new.ad_headline,
         primeiro_contato_em = new.criado_em,
         canal_aquisicao = 'Meta Ads'
    from public.clinicas c
   where c.instancia_whatsapp = new.instancia
     and l.clinica_id = c.id
     and l.ctwa_clid is null
     and l.criado_em > new.criado_em - interval '10 minutes'
     and right(regexp_replace(l.telefone,'\D','','g'),8)
         = right(regexp_replace(split_part(new.remote_jid,'@',1),'\D','','g'),8);
  return new;
end $$;

create or replace function public.lead_recebe_anuncio()
returns trigger language plpgsql security definer set search_path = public as $$
declare cap record;
begin
  if new.ctwa_clid is not null or new.telefone is null then return new; end if;
  select h.ctwa_clid, h.ad_id, h.ad_headline, h.criado_em into cap
    from public.helo_captura_anuncio h
    join public.clinicas c on c.instancia_whatsapp = h.instancia
   where c.id = new.clinica_id
     and h.ctwa_clid is not null
     and h.criado_em > now() - interval '10 minutes'
     and right(regexp_replace(split_part(h.remote_jid,'@',1),'\D','','g'),8)
         = right(regexp_replace(new.telefone,'\D','','g'),8)
   order by h.criado_em asc limit 1;
  if found then
    new.ctwa_clid := cap.ctwa_clid;
    new.anuncio_id := coalesce(new.anuncio_id, cap.ad_id);
    new.ad_headline := cap.ad_headline;
    new.primeiro_contato_em := cap.criado_em;
    new.canal_aquisicao := 'Meta Ads';
  end if;
  return new;
end $$;

create or replace trigger trg_captura_extrai before insert on public.helo_captura_anuncio
  for each row execute function public.captura_extrai();

create or replace trigger trg_captura_aplica_lead after insert on public.helo_captura_anuncio
  for each row execute function public.captura_aplica_lead();

create or replace trigger trg_lead_recebe_anuncio before insert on public.leads
  for each row execute function public.lead_recebe_anuncio();

-- Preenche o lead 978 (Advaldo), que gerou a captura de teste de 17/12.
update public.helo_captura_anuncio h
   set ctwa_clid   = nullif(h.contexto->'data_contextInfo'->'externalAdReply'->>'ctwaClid',''),
       ad_id       = nullif(h.contexto->'data_contextInfo'->'externalAdReply'->>'sourceId',''),
       ad_headline = nullif(h.contexto->'data_contextInfo'->'externalAdReply'->>'title','')
 where h.id = 38 and h.ctwa_clid is null;

update public.leads l
   set ctwa_clid = h.ctwa_clid, anuncio_id = coalesce(l.anuncio_id, h.ad_id),
       ad_headline = h.ad_headline, primeiro_contato_em = h.criado_em,
       canal_aquisicao = 'Meta Ads'
  from public.helo_captura_anuncio h
 where l.id = 978 and l.clinica_id = 39 and h.id = 38 and l.ctwa_clid is null;
