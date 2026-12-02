-- ============================================================================
-- Helô · memória — tela de aprovação (fase 3)
--
-- Quem aprova o que a Helô aprende NÃO é "todo administrador da Herval": é só
-- quem tiver o interruptor `aprova_memoria_helo` ligado na própria linha de
-- `autorizacoes`. CRC, atendente e qualquer administrador futuro nascem com ele
-- desligado e não leem nem gravam `helo_memoria`, mesmo sendo `herval_admin`.
--
-- O interruptor só se liga aqui, no SQL editor (dono do banco). `authenticated`
-- só tem SELECT da própria linha em `autorizacoes`, então ninguém se promove
-- pelo navegador. O n8n continua lendo a tabela como dono, sem passar por RLS.
-- ============================================================================
alter table public.autorizacoes
  add column if not exists aprova_memoria_helo boolean not null default false;

-- Só faz sentido para administrador da Herval.
alter table public.autorizacoes drop constraint if exists autorizacoes_aprovador_e_herval;
alter table public.autorizacoes add constraint autorizacoes_aprovador_e_herval check (
  not aprova_memoria_helo or papel = 'herval_admin'
);

create or replace function public.aprova_memoria_helo()
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.autorizacoes a
    where a.usuario_id = auth.uid()
      and a.ativo
      and a.papel = 'herval_admin'
      and a.aprova_memoria_helo
  );
$$;

-- Leitura, criação e edição só para o aprovador. Sem DELETE: o que sai de uso
-- é arquivado, nunca apagado.
drop policy if exists "Aprovador le a memoria" on public.helo_memoria;
create policy "Aprovador le a memoria" on public.helo_memoria
  for select to authenticated using (public.aprova_memoria_helo());

drop policy if exists "Aprovador cria memoria" on public.helo_memoria;
create policy "Aprovador cria memoria" on public.helo_memoria
  for insert to authenticated with check (public.aprova_memoria_helo());

drop policy if exists "Aprovador edita memoria" on public.helo_memoria;
create policy "Aprovador edita memoria" on public.helo_memoria
  for update to authenticated
  using (public.aprova_memoria_helo())
  with check (public.aprova_memoria_helo());

grant select, insert, update on table public.helo_memoria to authenticated;
grant usage, select on sequence public.helo_memoria_id_seq to authenticated;

-- Contas que aprovam hoje (decisão do Pedro em 02/12/2026): Pedro e Equipe.
update public.autorizacoes
   set aprova_memoria_helo = true
 where papel = 'herval_admin'
   and usuario_id in (
     '3d931baf-839e-42ab-9ce6-5308349d5e38', -- Pedro
     '827fdc59-8732-47b4-815d-6ccd9bcce910'  -- Equipe
   );
