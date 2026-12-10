-- Módulo Colaboradores — CRC da Herval Marketing, multi-clínica.
-- Aplicado em produção (projeto tzwekmdtplstscmwtvsj) em 3 migrations via
-- `apply_migration`, nesta ordem. Este arquivo é o registro/repetível; não
-- precisa rodar de novo se já aplicado (todo `create`/`alter` é idempotente
-- ou usa `drop ... if exists` antes).
--
-- Decisão de arquitetura (aprovada pelo dono, depois de avaliar o risco):
-- NÃO alterar `autorizacoes` em formato nem em chave primária. Continua 1
-- linha = 1 usuário; para `colaborador_crc` essa linha é identidade global
-- (clinica_id null, mesmo padrão de `herval_admin`) — nunca a clínica em si.
-- O vínculo muitos-para-muitos vive inteiro numa tabela nova e separada.
-- Nenhuma condição das policies antigas foi reescrita: todas só ganharam um
-- "or" novo. `herval_admin`, `cliente_admin` e `cliente_operacional`
-- continuam com o mesmo comportamento de antes, testado e confirmado abaixo.

-- ============================================================
-- Migration 1 — colaboradores_crc_multiclinica
-- ============================================================

alter table public.autorizacoes
  drop constraint if exists autorizacoes_papel_da_lista;

alter table public.autorizacoes
  add constraint autorizacoes_papel_da_lista check (
    papel = any (array['herval_admin', 'cliente_admin', 'cliente_operacional', 'colaborador_crc'])
  );

alter table public.autorizacoes
  drop constraint if exists autorizacoes_operacao_coerente;

alter table public.autorizacoes
  add constraint autorizacoes_operacao_coerente check (
    (papel in ('herval_admin', 'colaborador_crc') and clinica_id is null)
    or (papel not in ('herval_admin', 'colaborador_crc') and clinica_id is not null)
  );

create table if not exists public.colaborador_clinicas (
  usuario_id   uuid not null references auth.users (id) on delete cascade,
  clinica_id   integer not null references public.clinicas (id) on delete restrict,
  status       text not null default 'ativo' check (status in ('ativo', 'revogado')),
  criado_em    timestamptz not null default now(),
  concedido_por uuid references auth.users (id) on delete set null,
  revogado_em  timestamptz,
  revogado_por uuid references auth.users (id) on delete set null,
  primary key (usuario_id, clinica_id)
);

create index if not exists colaborador_clinicas_clinica_id_idx
  on public.colaborador_clinicas (clinica_id);

alter table public.colaborador_clinicas enable row level security;

create policy "Colaborador le os proprios vinculos"
  on public.colaborador_clinicas
  for select
  using (auth.uid() = usuario_id);

revoke all on public.colaborador_clinicas from anon;
revoke all on public.colaborador_clinicas from authenticated;
grant select on public.colaborador_clinicas to authenticated;

create table if not exists public.colaborador_atividades (
  id             bigserial primary key,
  usuario_id     uuid references auth.users (id) on delete set null,
  clinica_id     integer references public.clinicas (id) on delete set null,
  tipo_acao      text not null,
  tabela_afetada text,
  registro_id    text,
  detalhe        jsonb,
  criado_em      timestamptz not null default now()
);

create index if not exists colaborador_atividades_usuario_id_idx
  on public.colaborador_atividades (usuario_id);
create index if not exists colaborador_atividades_clinica_id_idx
  on public.colaborador_atividades (clinica_id);

alter table public.colaborador_atividades enable row level security;

create policy "Herval admin le o historico de colaboradores"
  on public.colaborador_atividades
  for select
  using ((select public.eh_herval_admin()));

revoke all on public.colaborador_atividades from anon;
revoke all on public.colaborador_atividades from authenticated;
grant select on public.colaborador_atividades to authenticated;

create or replace function public.clinica_vinculada_ao_colaborador(p_clinica_id integer)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.colaborador_clinicas cc
    where cc.usuario_id = auth.uid()
      and cc.status = 'ativo'
      and cc.clinica_id = p_clinica_id
  );
$$;

create or replace function public.lead_vinculado_ao_colaborador(p_lead_id integer)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.leads l
    where l.id = p_lead_id
      and public.clinica_vinculada_ao_colaborador(l.clinica_id)
  );
$$;

revoke all on function public.clinica_vinculada_ao_colaborador(integer) from public;
revoke all on function public.lead_vinculado_ao_colaborador(integer) from public;
grant execute on function public.clinica_vinculada_ao_colaborador(integer) to authenticated;
grant execute on function public.lead_vinculado_ao_colaborador(integer) to authenticated;

alter policy "le_a_propria_operacao" on public.leads
  using (
    public.eh_herval_admin()
    or clinica_id = public.operacao_do_usuario()
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  );

alter policy "cria_na_propria_operacao" on public.leads
  with check (
    public.eh_herval_admin()
    or clinica_id = public.operacao_do_usuario()
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  );

alter policy "atualiza_a_propria_operacao" on public.leads
  using (
    public.eh_herval_admin()
    or clinica_id = public.operacao_do_usuario()
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  )
  with check (
    public.eh_herval_admin()
    or clinica_id = public.operacao_do_usuario()
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  );

drop policy if exists "le_a_propria_operacao" on public.mensagens;
create policy "le_a_propria_operacao"
  on public.mensagens for select
  to authenticated
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1 from public.leads l
      where l.id = mensagens.lead_id
        and l.clinica_id = (select public.operacao_do_usuario())
    )
    or public.lead_vinculado_ao_colaborador(mensagens.lead_id)
  );

alter policy "cria_na_propria_operacao" on public.mensagens
  with check (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  );

alter policy "atualiza_a_propria_operacao" on public.mensagens
  using (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  )
  with check (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  );

alter policy "le_a_propria_operacao" on public.agendamentos
  using (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  );

alter policy "cria_na_propria_operacao" on public.agendamentos
  with check (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  );

alter policy "atualiza_a_propria_operacao" on public.agendamentos
  using (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  )
  with check (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  );

alter policy "tarefas_leitura_autenticada" on public.tarefas
  using (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  );

alter policy "tarefas_criacao_autenticada" on public.tarefas
  with check (
    tipo = 'manual'
    and (
      public.eh_herval_admin()
      or public.lead_na_operacao(lead_id)
      or public.lead_vinculado_ao_colaborador(lead_id)
    )
  );

alter policy "tarefas_decisao_autenticada" on public.tarefas
  using (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  )
  with check (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  );

alter policy "Equipe le as notas" on public.notas
  using (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  );

alter policy "Equipe escreve nota" on public.notas
  with check (
    auth.uid() = autor_id
    and (
      public.eh_herval_admin()
      or public.lead_na_operacao(lead_id)
      or public.lead_vinculado_ao_colaborador(lead_id)
    )
  );

alter policy "Equipe le o historico de etapas" on public.lead_etapa_eventos
  using (
    public.eh_herval_admin()
    or public.lead_na_operacao(lead_id)
    or public.lead_vinculado_ao_colaborador(lead_id)
  );

alter policy "Equipe registra mudanca de etapa" on public.lead_etapa_eventos
  with check (
    auth.uid() = autor_id
    and (
      public.eh_herval_admin()
      or public.lead_na_operacao(lead_id)
      or public.lead_vinculado_ao_colaborador(lead_id)
    )
  );

-- ============================================================
-- Migration 2 — colaboradores_crc_leitura_clinicas
-- ============================================================

alter policy "le_a_propria_operacao" on public.clinicas
  using (
    public.eh_herval_admin()
    or id = public.operacao_do_usuario()
    or public.clinica_vinculada_ao_colaborador(id)
  );

-- ============================================================
-- Testado antes de aplicar (transação com rollback, nada gravado):
-- usuário simulado com vínculo ativo só na clínica 39 viu o lead sintético
-- da 39 e NÃO viu o da clínica 40; `cliente_admin` real da clínica 18 usado
-- no teste manteve `operacao_do_usuario() = 18` intacto. `get_advisors`
-- (security) sem erro novo.
-- ============================================================

-- ============================================================
-- Migration 3 — colaboradores_crc_leitura_agenda (incremento 6)
-- ============================================================
-- Aplicada via apply_migration; registrada aqui só agora, espelhando
-- exatamente o que está em produção (conferido por introspecção do banco).

create or replace function public.unidade_vinculada_ao_colaborador(p_unidade_id integer)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1 from public.unidades u
    where u.id = p_unidade_id
      and public.clinica_vinculada_ao_colaborador(u.clinica_id)
  );
$$;

revoke all on function public.unidade_vinculada_ao_colaborador(integer) from public;
grant execute on function public.unidade_vinculada_ao_colaborador(integer) to authenticated;

create or replace function public.profissional_vinculado_ao_colaborador(p_profissional_id integer)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.profissional_unidades pu
    join public.unidades u on u.id = pu.unidade_id
    where pu.profissional_id = p_profissional_id
      and public.clinica_vinculada_ao_colaborador(u.clinica_id)
  );
$$;

revoke all on function public.profissional_vinculado_ao_colaborador(integer) from public;
grant execute on function public.profissional_vinculado_ao_colaborador(integer) to authenticated;

alter policy "le_a_propria_operacao" on public.unidades
  using (
    public.eh_herval_admin()
    or clinica_id = public.operacao_do_usuario()
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  );

alter policy "le_a_propria_operacao" on public.agenda_ocupados
  using (
    public.eh_herval_admin()
    or clinica_id = public.operacao_do_usuario()
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  );

alter policy "le_a_propria_operacao" on public.profissional_unidades
  using (
    public.eh_herval_admin()
    or public.unidade_na_operacao(unidade_id)
    or public.unidade_vinculada_ao_colaborador(unidade_id)
  );

alter policy "le_a_propria_operacao" on public.profissionais
  using (
    public.eh_herval_admin()
    or public.profissional_na_operacao(id)
    or public.profissional_vinculado_ao_colaborador(id)
  );

alter policy "le_a_propria_operacao" on public.profissional_especialidades
  using (
    public.eh_herval_admin()
    or public.profissional_na_operacao(profissional_id)
    or public.profissional_vinculado_ao_colaborador(profissional_id)
  );

-- ============================================================
-- Migration 4 — colaboradores_crc_leitura_propria_atividade (incremento 8)
-- ============================================================
-- Tela de Métricas do CRC: lê o próprio histórico em colaborador_atividades
-- (gravado desde o incremento 7). Só existia policy de SELECT para
-- herval_admin — esta é aditiva, libera só as PRÓPRIAS linhas.

create policy "Colaborador le a propria atividade"
  on public.colaborador_atividades
  for select
  using (usuario_id = auth.uid());
