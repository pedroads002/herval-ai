-- Categorias novas de template + modelos no chat.
-- STATUS: PREPARADO, NÃO APLICADO. Aplicar só com aprovação explícita do dono.
--
-- 1) Categorias "do sistema" x categorias novas.
--    As 6 de hoje (a Helô lê o template ATIVO delas pela `chave`) ficam
--    `sistema = true` e continuam com um único template ativo por clínica.
--    As que a Herval criar pela tela nascem `sistema = false`: ali "ativo" quer
--    dizer "disponível no chat", e pode haver vários ativos ao mesmo tempo.
--
-- 2) O índice único "um ativo por clínica e categoria" passa a valer só para as
--    categorias do sistema. Como um índice parcial não enxerga outra tabela, o
--    que decide é `templates.unico_ativo`, preenchido por um gatilho a partir da
--    categoria. Todas as linhas de hoje ficam `true`, então nada muda para elas.
--
-- 3) O colaborador (colaborador_crc) passa a LER os templates das clínicas
--    vinculadas a ele, para o botão "Modelos" do chat. Só leitura, aditiva.
--
-- Desfazer (nesta ordem):
--   drop policy le_mensagens_do_colaborador_vinculado on public.template_mensagens;
--   drop policy le_templates_do_colaborador_vinculado on public.templates;
--   drop index public.templates_ativo_unico_por_categoria;
--   create unique index templates_ativo_unico_por_categoria
--     on public.templates (clinica_id, categoria_id) where ativo;   -- exige 1 ativo por categoria
--   drop trigger trg_template_unico_ativo on public.templates;
--   drop function public.trg_template_unico_ativo();
--   alter table public.templates drop column unico_ativo;
--   alter table public.template_categorias drop column sistema;

begin;

-- 1) Categorias do sistema
alter table public.template_categorias
  add column if not exists sistema boolean not null default false;

update public.template_categorias
   set sistema = true
 where chave in (
   'atendimento',
   'agendamento_confirmacao',
   'agendamento_lembrete_24h',
   'agendamento_lembrete_2h',
   'reagendamento',
   'cancelamento'
 );

-- 2) Um ativo por clínica e categoria, só nas categorias do sistema
alter table public.templates
  add column if not exists unico_ativo boolean not null default true;

create or replace function public.trg_template_unico_ativo()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Categoria que não existe mais (não deveria acontecer: há chave estrangeira)
  -- fica no comportamento antigo, o mais restritivo.
  new.unico_ativo := coalesce(
    (select c.sistema from public.template_categorias c where c.id = new.categoria_id),
    true);
  return new;
end;
$$;

drop trigger if exists trg_template_unico_ativo on public.templates;
create trigger trg_template_unico_ativo
  before insert or update of categoria_id on public.templates
  for each row execute function public.trg_template_unico_ativo();

drop index if exists public.templates_ativo_unico_por_categoria;
create unique index templates_ativo_unico_por_categoria
  on public.templates (clinica_id, categoria_id)
  where ativo and unico_ativo;

-- 3) Leitura pelo colaborador vinculado (aditiva; as regras de hoje ficam)
create policy le_templates_do_colaborador_vinculado
  on public.templates
  for select
  to authenticated
  using (public.clinica_vinculada_ao_colaborador(clinica_id));

create policy le_mensagens_do_colaborador_vinculado
  on public.template_mensagens
  for select
  to authenticated
  using (
    exists (
      select 1
        from public.templates t
       where t.id = template_mensagens.template_id
         and public.clinica_vinculada_ao_colaborador(t.clinica_id)
    )
  );

commit;
