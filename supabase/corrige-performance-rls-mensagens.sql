-- Corrige o timeout de "Conversas" no acesso CLIENTE (03/12/2026).
--
-- Causa: a política de leitura de `mensagens` chamava `eh_herval_admin() OR
-- lead_na_operacao(lead_id)` direto no `using`. Para o ADM, o curto-circuito
-- do `OR` evita a segunda chamada. Para o CLIENTE, `eh_herval_admin()` é
-- sempre falso, então `lead_na_operacao(lead_id)` roda para TODA linha de
-- `mensagens` (confirmado com EXPLAIN ANALYZE: ~5,1 s só para uma página de
-- 1000 linhas, na clínica 39 com ~11,4 mil mensagens), porque nem a função
-- nem a subconsulta correlacionada são hoisted pelo planner como invariantes.
--
-- Esta migration reescreve só a política de SELECT (a que carrega a tela de
-- Conversas) envolvendo as chamadas de função com `(select ...)`, igual à
-- recomendação do próprio advisor de performance do Supabase
-- (auth_rls_initplan): isso permite ao planner computar
-- `eh_herval_admin()`/`operacao_do_usuario()` uma única vez (InitPlan) em vez
-- de reavaliar por linha, e troca a função opaca `lead_na_operacao` por um
-- `exists` direto contra `leads`, que o planner consegue hashear.
--
-- Testado com EXPLAIN ANALYZE e com inserção temporária (revertida) de lead e
-- mensagem de outra clínica, em transação com rollback, antes de aplicar:
-- tempo da mesma página caiu de ~5,1 s para ~24 ms; isolamento confirmado (o
-- usuário da clínica 39 não viu a mensagem da clínica 18; o admin viu as
-- duas). Mesmo resultado lógico, só muda o plano de execução.
--
-- INSERT/UPDATE de `mensagens` (e as outras quatro tabelas que usam
-- `lead_na_operacao`: agendamentos, tarefas, notas, lead_etapa_eventos) não
-- foram tocados nesta migration — não é onde o timeout acontece hoje (grava
-- linha a linha, baixo volume). Ficam para uma rodada futura, se precisar.

drop policy if exists "le_a_propria_operacao" on public.mensagens;

create policy "le_a_propria_operacao"
  on public.mensagens for select
  to authenticated
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1
      from public.leads l
      where l.id = mensagens.lead_id
        and l.clinica_id = (select public.operacao_do_usuario())
    )
  );
