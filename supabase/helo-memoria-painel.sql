-- ============================================================================
-- Herval AI · tela "Memória da Helô" (fase 1): acesso do painel + limite de vagas
--
-- O painel (só quem é Herval) passa a LER e GRAVAR `helo_memoria` e a LER
-- `helo_avaliacoes`. O n8n continua com a credencial direta (ignora RLS).
-- Sem DELETE: descartar = arquivar.
--
-- A leitura da Helô (ler-estado.sql) pega no máximo 10 itens aprovados por
-- clínica (globais + os da clínica). O gatilho abaixo impede aprovar o 11º,
-- para nenhum item aprovado ficar silenciosamente de fora do prompt.
-- ============================================================================
create policy "Herval le a memoria" on public.helo_memoria
  for select to authenticated using (public.eh_herval_admin());
create policy "Herval cria na memoria" on public.helo_memoria
  for insert to authenticated with check (public.eh_herval_admin());
create policy "Herval edita a memoria" on public.helo_memoria
  for update to authenticated using (public.eh_herval_admin()) with check (public.eh_herval_admin());
grant select, insert, update on table public.helo_memoria to authenticated;
grant usage, select on sequence public.helo_memoria_id_seq to authenticated;

create policy "Herval le as avaliacoes" on public.helo_avaliacoes
  for select to authenticated using (public.eh_herval_admin());
grant select on table public.helo_avaliacoes to authenticated;

create or replace function public.helo_memoria_limite_vagas()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  globais integer;
  da_clinica integer;
begin
  if new.status <> 'aprovada' then
    return new;
  end if;

  select count(*) into globais
    from helo_memoria
   where status = 'aprovada' and clinica_id is null and id is distinct from new.id;

  if new.clinica_id is null then
    select coalesce(max(c), 0) into da_clinica
      from (select count(*) as c from helo_memoria
             where status = 'aprovada' and clinica_id is not null and id is distinct from new.id
             group by clinica_id) x;
  else
    select count(*) into da_clinica
      from helo_memoria
     where status = 'aprovada' and clinica_id = new.clinica_id and id is distinct from new.id;
  end if;

  if globais + da_clinica + 1 > 10 then
    raise exception 'helo_memoria_sem_vaga: a Helo le no maximo 10 itens aprovados por clinica (globais + da clinica). Arquive um antes.';
  end if;
  return new;
end;
$$;

drop trigger if exists helo_memoria_limite_vagas on public.helo_memoria;
create trigger helo_memoria_limite_vagas
  before insert or update on public.helo_memoria
  for each row execute function public.helo_memoria_limite_vagas();
