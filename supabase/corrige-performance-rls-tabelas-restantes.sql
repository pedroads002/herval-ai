-- Continuação da correção de performance de RLS iniciada em
-- `corrige-performance-rls-agendamentos-eventos-tarefas-notas.sql` (04/12,
-- migration `corrige_performance_rls_agendamentos_eventos_tarefas_notas`).
--
-- Mesmo padrão provado: `eh_herval_admin()`/`operacao_do_usuario()` sem
-- argumento são STABLE mas dependem de auth.uid() por dentro — o planner
-- só os trata como "avaliados uma vez por consulta" (initplan) quando a
-- chamada vem embrulhada em `(select ...)`; sem isso, sob volume real
-- (muitos leads/mensagens por clínica), a Supabase acusa
-- "canceling statement due to statement timeout" nas telas que agregam
-- várias linhas (Visão Geral, Relatórios, Funil), reportado para as
-- clínicas mais recentes (Dr. Gustavo, Dr. Mateus, Dra. Fabiana).
--
-- As quatro tabelas corrigidas em 04/12 (agendamentos, lead_etapa_eventos,
-- tarefas, notas) usavam a mesma lógica booleana de antes, só reescrita.
-- Esta migration faz o mesmo para o restante do schema que ainda usa o
-- padrão lento: nenhuma regra de acesso muda, só a forma de avaliar.
--
-- `lead_na_operacao(lead_id)`, `profissional_na_operacao(id)` e
-- `unidade_na_operacao(id)` chamam `operacao_do_usuario()` sem o
-- `(select ...)` por dentro da própria função — embrulhar a chamada no
-- call site não ajuda nesse caso, por isso essas três são substituídas
-- por EXISTS equivalente, com a chamada interna já embrulhada (mesma
-- técnica usada em agendamentos/notas/tarefas/lead_etapa_eventos).
-- `clinica_vinculada_ao_colaborador(id)` depende do id de cada linha
-- (correlacionada) e usa auth.uid() direto, não de operacao_do_usuario():
-- continua como está, igual ao padrão já aprovado.

-- leads (tabela mais central do sistema — maior impacto esperado)
drop policy if exists "le_a_propria_operacao" on public.leads;
create policy "le_a_propria_operacao" on public.leads
  for select
  using (
    (select public.eh_herval_admin())
    or (clinica_id = (select public.operacao_do_usuario()))
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  );

-- clinicas
drop policy if exists "le_a_propria_operacao" on public.clinicas;
create policy "le_a_propria_operacao" on public.clinicas
  for select
  using (
    (select public.eh_herval_admin())
    or (id = (select public.operacao_do_usuario()))
    or public.clinica_vinculada_ao_colaborador(id)
  );

-- agenda_ocupados
drop policy if exists "le_a_propria_operacao" on public.agenda_ocupados;
create policy "le_a_propria_operacao" on public.agenda_ocupados
  for select
  using (
    (select public.eh_herval_admin())
    or (clinica_id = (select public.operacao_do_usuario()))
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  );

-- clinica_especialidades
drop policy if exists "le_a_propria_operacao" on public.clinica_especialidades;
create policy "le_a_propria_operacao" on public.clinica_especialidades
  for select
  using (
    (select public.eh_herval_admin())
    or (clinica_id = (select public.operacao_do_usuario()))
  );

-- clinica_fotos
drop policy if exists "le_a_propria_operacao" on public.clinica_fotos;
create policy "le_a_propria_operacao" on public.clinica_fotos
  for select
  using (
    (select public.eh_herval_admin())
    or (clinica_id = (select public.operacao_do_usuario()))
  );

-- follow_up_mensagens
drop policy if exists "follow_up_mensagens_leitura_autenticada" on public.follow_up_mensagens;
create policy "follow_up_mensagens_leitura_autenticada" on public.follow_up_mensagens
  for select
  using (
    (clinica_id is null)
    or (select public.eh_herval_admin())
    or (clinica_id = (select public.operacao_do_usuario()))
  );

-- integracoes_whatsapp
drop policy if exists "Le a propria integracao de whatsapp" on public.integracoes_whatsapp;
create policy "Le a propria integracao de whatsapp" on public.integracoes_whatsapp
  for select
  using (
    (select public.eh_herval_admin())
    or (clinica_id = (select public.operacao_do_usuario()))
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  );

-- templates
drop policy if exists "le_a_propria_operacao" on public.templates;
create policy "le_a_propria_operacao" on public.templates
  for select
  using (
    (select public.eh_herval_admin())
    or (clinica_id = (select public.operacao_do_usuario()))
  );

-- template_mensagens
drop policy if exists "le_a_propria_operacao" on public.template_mensagens;
create policy "le_a_propria_operacao" on public.template_mensagens
  for select
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1 from public.templates t
      where t.id = template_mensagens.template_id
        and t.clinica_id = (select public.operacao_do_usuario())
    )
  );

-- unidades
drop policy if exists "le_a_propria_operacao" on public.unidades;
create policy "le_a_propria_operacao" on public.unidades
  for select
  using (
    (select public.eh_herval_admin())
    or (clinica_id = (select public.operacao_do_usuario()))
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  );

-- vendas (bypassa lead_na_operacao: inline com operacao_do_usuario() embrulhado)
drop policy if exists "le_vendas_da_operacao" on public.vendas;
create policy "le_vendas_da_operacao" on public.vendas
  for select
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1 from public.leads l
      where l.id = vendas.lead_id
        and l.clinica_id = (select public.operacao_do_usuario())
    )
  );

-- ligacoes
drop policy if exists "le_a_propria_operacao" on public.ligacoes;
create policy "le_a_propria_operacao" on public.ligacoes
  for select
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1 from public.leads l
      where l.id = ligacoes.lead_id
        and l.clinica_id = (select public.operacao_do_usuario())
    )
  );

-- agendamento_remarcacoes
drop policy if exists "le_a_propria_operacao" on public.agendamento_remarcacoes;
create policy "le_a_propria_operacao" on public.agendamento_remarcacoes
  for select
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1 from public.leads l
      where l.id = agendamento_remarcacoes.lead_id
        and l.clinica_id = (select public.operacao_do_usuario())
    )
  );

-- profissionais (bypassa profissional_na_operacao/profissional_vinculado_ao_colaborador)
drop policy if exists "le_a_propria_operacao" on public.profissionais;
create policy "le_a_propria_operacao" on public.profissionais
  for select
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1
      from public.profissional_unidades pu
      join public.unidades u on u.id = pu.unidade_id
      where pu.profissional_id = profissionais.id
        and u.clinica_id = (select public.operacao_do_usuario())
    )
    or exists (
      select 1
      from public.profissional_unidades pu
      join public.unidades u on u.id = pu.unidade_id
      where pu.profissional_id = profissionais.id
        and public.clinica_vinculada_ao_colaborador(u.clinica_id)
    )
  );

-- profissional_especialidades
drop policy if exists "le_a_propria_operacao" on public.profissional_especialidades;
create policy "le_a_propria_operacao" on public.profissional_especialidades
  for select
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1
      from public.profissional_unidades pu
      join public.unidades u on u.id = pu.unidade_id
      where pu.profissional_id = profissional_especialidades.profissional_id
        and u.clinica_id = (select public.operacao_do_usuario())
    )
    or exists (
      select 1
      from public.profissional_unidades pu
      join public.unidades u on u.id = pu.unidade_id
      where pu.profissional_id = profissional_especialidades.profissional_id
        and public.clinica_vinculada_ao_colaborador(u.clinica_id)
    )
  );

-- profissional_unidades (bypassa unidade_na_operacao/unidade_vinculada_ao_colaborador)
drop policy if exists "le_a_propria_operacao" on public.profissional_unidades;
create policy "le_a_propria_operacao" on public.profissional_unidades
  for select
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1 from public.unidades u
      where u.id = profissional_unidades.unidade_id
        and u.clinica_id = (select public.operacao_do_usuario())
    )
    or exists (
      select 1 from public.unidades u
      where u.id = profissional_unidades.unidade_id
        and public.clinica_vinculada_ao_colaborador(u.clinica_id)
    )
  );
