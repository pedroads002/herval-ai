-- Corrige timeout real em Visão Geral / Conversas / Relatórios para clínicas
-- com poucas mensagens dentro de uma tabela `mensagens` grande (ex.: Dr.
-- Gustavo, clínica 40).
--
-- Causa: a policy de SELECT de `mensagens` chamava a função
-- `lead_vinculado_ao_colaborador(lead_id)` diretamente no OR. Por ser uma
-- função opaca (não um EXISTS inline), o planner do Postgres não consegue
-- reescrevê-la como hashed subplan/semi-join — ela é executada uma vez POR
-- LINHA da tabela inteira sempre que as duas primeiras condições (admin /
-- própria clínica) são falsas, o que é o caso para quase toda linha de uma
-- clínica com pouco volume lendo uma tabela com o volume de todas as
-- clínicas somadas. Medido: ~7,2s para UMA página de 1000 linhas (offset
-- 15000) com o papel do Dr. Gustavo — e o teto de leitura em páginas (até
-- ~16 páginas) estourava qualquer statement_timeout.
--
-- Fix: troca a chamada de função por um EXISTS inline equivalente, correlato
-- só por `l.id = mensagens.lead_id` — exatamente a forma que a condição
-- anterior ("própria clínica") já usa, e que o Postgres já otimiza como
-- hashed subplan (calcula o conjunto de leads elegíveis uma vez, não por
-- linha). Medido depois do fix, mesmo cenário: ~4ms (era ~7200ms).
--
-- Só a policy de SELECT muda. INSERT/UPDATE de mensagens aplicam a regra a
-- UMA linha (a que está sendo criada/editada), não a um scan da tabela
-- inteira — não têm o mesmo problema e não foram tocadas.

drop policy if exists "le_a_propria_operacao" on public.mensagens;
create policy "le_a_propria_operacao" on public.mensagens
  for select
  using (
    (select public.eh_herval_admin())
    or exists (
      select 1 from public.leads l
      where l.id = mensagens.lead_id
        and l.clinica_id = (select public.operacao_do_usuario())
    )
    or exists (
      select 1
      from public.leads l
      join public.colaborador_clinicas cc on cc.clinica_id = l.clinica_id
      where l.id = mensagens.lead_id
        and cc.usuario_id = (select auth.uid())
        and cc.status = 'ativo'
    )
  );
