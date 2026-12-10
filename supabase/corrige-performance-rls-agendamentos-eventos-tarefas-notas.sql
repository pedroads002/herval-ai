-- Corrige o timeout em Visão Geral/Relatórios no acesso colaborador_crc (10/12/2026).
--
-- Mesmo problema já corrigido em `mensagens`
-- (corrige-performance-rls-mensagens.sql, 03/12/2026): a política de SELECT
-- chamava `eh_herval_admin() OR lead_na_operacao(lead_id) OR
-- lead_vinculado_ao_colaborador(lead_id)` direto no `using`, sem `(select
-- ...)`. Para o ADM o curto-circuito do primeiro `OR` evita o resto; para
-- CLIENTE/colaborador_crc, as duas funções (cada uma com uma subconsulta
-- correlacionada contra `leads`, e a segunda ainda atravessando
-- `colaborador_clinicas`) rodam para TODA linha — confirmado pelo timeout real
-- em Visão Geral e Relatórios ao testar o acesso colaborador_crc da Clínica 40.
--
-- Esta migration repete a correção de `mensagens` em `agendamentos` e
-- `lead_etapa_eventos` — as duas tabelas lidas sem filtro de clínica por
-- Visão Geral/Relatórios, onde o timeout apareceu — e, pela mesma causa, em
-- `tarefas` e `notas` (Fila de Tarefas e as notas de um lead travariam do
-- mesmo jeito assim que alguém não-admin abrisse uma tela com histórico
-- grande, mesmo sem ter sido reportado ainda).
--
-- Só a política de SELECT em cada tabela — onde o volume de leitura é alto.
-- INSERT/UPDATE continuam como estão: gravam linha a linha, baixo volume, sem
-- o mesmo problema (mesmo critério da correção de `mensagens`).
--
-- Mesma lógica booleana de antes, só reescrita para o planner resolver
-- `eh_herval_admin()`/`operacao_do_usuario()` uma vez (InitPlan) em vez de por
-- linha, e troca `lead_na_operacao`/`lead_vinculado_ao_colaborador` (funções
-- opacas com subconsulta correlacionada) por `exists` inline, que o planner
-- consegue achatar e indexar — igual à recomendação do advisor de performance
-- do Supabase (auth_rls_initplan).

drop policy if exists "le_a_propria_operacao" on public.agendamentos;

create policy "le_a_propria_operacao"
  on public.agendamentos for select
  to authenticated
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1
      from public.leads l
      where l.id = agendamentos.lead_id
        and l.clinica_id = (select public.operacao_do_usuario())
    )
    or exists (
      select 1
      from public.leads l
      join public.colaborador_clinicas cc on cc.clinica_id = l.clinica_id
      where l.id = agendamentos.lead_id
        and cc.usuario_id = auth.uid()
        and cc.status = 'ativo'
    )
  );

drop policy if exists "Equipe le o historico de etapas" on public.lead_etapa_eventos;

create policy "Equipe le o historico de etapas"
  on public.lead_etapa_eventos for select
  to authenticated
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1
      from public.leads l
      where l.id = lead_etapa_eventos.lead_id
        and l.clinica_id = (select public.operacao_do_usuario())
    )
    or exists (
      select 1
      from public.leads l
      join public.colaborador_clinicas cc on cc.clinica_id = l.clinica_id
      where l.id = lead_etapa_eventos.lead_id
        and cc.usuario_id = auth.uid()
        and cc.status = 'ativo'
    )
  );

drop policy if exists "tarefas_leitura_autenticada" on public.tarefas;

create policy "tarefas_leitura_autenticada"
  on public.tarefas for select
  to authenticated
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1
      from public.leads l
      where l.id = tarefas.lead_id
        and l.clinica_id = (select public.operacao_do_usuario())
    )
    or exists (
      select 1
      from public.leads l
      join public.colaborador_clinicas cc on cc.clinica_id = l.clinica_id
      where l.id = tarefas.lead_id
        and cc.usuario_id = auth.uid()
        and cc.status = 'ativo'
    )
  );

drop policy if exists "Equipe le as notas" on public.notas;

create policy "Equipe le as notas"
  on public.notas for select
  to authenticated
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1
      from public.leads l
      where l.id = notas.lead_id
        and l.clinica_id = (select public.operacao_do_usuario())
    )
    or exists (
      select 1
      from public.leads l
      join public.colaborador_clinicas cc on cc.clinica_id = l.clinica_id
      where l.id = notas.lead_id
        and cc.usuario_id = auth.uid()
        and cc.status = 'ativo'
    )
  );
