-- Reativação automática por inatividade de 12h (clínica 39).
--
-- Pedido explícito do dono (10/12/2026), complemento da transferência para
-- especialista humana (ver transferencia-para-especialista.sql): se o lead
-- não estiver em Outros Contatos, Comparecimento, Venda Ganha ou Venda
-- Perdida (etapas em que a Helô nunca envia nada) e ficar 12h ou mais sem
-- resposta, a Helô DEVE assumir o atendimento de volta — esteja o lead
-- pausado manualmente pelo CRC, pausado pela transferência automática para
-- a especialista, ou simplesmente sem resposta por qualquer outro motivo.
--
-- Este arquivo documenta a lógica (aplicada direto no n8n, não é migration
-- de banco — nenhuma coluna nova). O workflow "Helô - Reativação por
-- inatividade (12h)" (id Dcg0m1EhhAAMVwjj) roda a cada 15 min:
--
-- 1) Detecta os leads elegíveis (mesma lógica de respondeu_at_id já usada
--    em "Helô - Alerta CRC (lead parado, já é paciente)" e no fix da
--    corrida de "Mensagens pendentes", mas SEM o filtro de
--    "coalesce(atendimento_ia,'') <> 'pause'" — de propósito, para cobrir
--    tanto o lead pausado quanto o não pausado):

select
  l.id as lead_id,
  l.nome,
  case when length(regexp_replace(coalesce(l.telefone,''), '[^0-9]', '', 'g')) in (10,11)
       then '55' || regexp_replace(coalesce(l.telefone,''), '[^0-9]', '', 'g')
       else regexp_replace(coalesce(l.telefone,''), '[^0-9]', '', 'g') end as telefone,
  btrim(coalesce(c.instancia_whatsapp,'')) as instancia,
  (select max(m2.id) from mensagens m2 where m2.lead_id = l.id and m2.remetente_tipo = 'Lead') as ultima_mensagem_lead_id
from leads l
join clinicas c on c.id = l.clinica_id
where l.clinica_id = 39
  and c.ativa is true
  and btrim(coalesce(c.instancia_whatsapp,'')) <> ''
  and regexp_replace(coalesce(l.telefone,''), '[^0-9]', '', 'g') <> ''
  and coalesce(l.etapa,'') not in ('Outros Contatos','Comparecimento','Venda Ganha','Venda Perdida')
  and exists (
    select 1 from mensagens m
    where m.lead_id = l.id and m.remetente_tipo = 'Lead'
      and m.id > coalesce((select max(respondeu_at_id) from mensagens where lead_id = l.id), 0)
      and m.criado_em < now() - interval '12 hours'
  );

-- 2) Para cada lead encontrado, manda uma mensagem de retomada fixa e curta
--    pela Evolution API (texto único, sem nome — o campo "nome" do lead vem
--    de várias origens e nem sempre é confiável, mesmo cuidado já tomado em
--    "Helô - Atendimento Pendente (checagem)"). Se o envio der certo:

with upd as (
  update leads
  set atendimento_ia = null, ia_pausada_em = null, ia_pausada_por = null
  where id = $1::int
  returning id
)
insert into mensagens (lead_id, remetente_tipo, remetente_nome, formato, texto, regra, status, respondeu_at_id)
select $1::int, 'IA', 'Helô', 'texto', $2::text, 'Helô - Reativação por inatividade (12h)', 'enviada', $3::int
from upd
returning id;

-- O respondeu_at_id gravado aqui é o id da última mensagem do próprio lead
-- (ultima_mensagem_lead_id, acima) — fecha o ciclo da trava anti-corrida:
-- no próximo ciclo de 15 min, a query do passo 1 já não encontra mais esse
-- lead (evita reenviar a mesma retomada em loop).
--
-- 3) Se o envio falhar, alerta o CRC em vez de reativar (mesmo padrão de
--    "Helô - Alerta CRC (lead parado, já é paciente)", com dedupe por
--    tarefa pendente — não acumula alerta duplicado a cada 15 min):

insert into mensagens (lead_id, remetente_tipo, formato, texto, regra)
select $1::int, 'Automática', 'texto', $2::text, $3::text
where not exists (
  select 1 from tarefas
  where lead_id = $1::int and regra = $3::text and status = 'Pendente'
);

insert into tarefas (lead_id, tipo, regra, acao_sugerida, prazo_em_minutos)
select $1::int, 'alerta-humano', $2::text, $3::text, $4::int
where not exists (
  select 1 from tarefas
  where lead_id = $1::int and regra = $2::text and status = 'Pendente'
);

-- Testado antes de publicar (sem tocar lead real): 5 leads descartáveis
-- criados na clínica 39 (pausado manual 13h, não pausado 13h, já
-- respondido, só 2h parado, etapa excluída) — a query de detecção, rodada
-- direto no Supabase, retornou só os 2 primeiros; a reativação, rodada
-- direto, confirmou que o lead some da lista depois (sem loop) e que o
-- estado de pausa é limpo; o dedupe do alerta, rodado duas vezes, confirmou
-- 1 tarefa só. mcp__n8n__test_workflow (pin data) confirmou a fiação do
-- grafo e a mensagem composta pelo Code node. Tudo apagado do banco antes
-- de publicar.
