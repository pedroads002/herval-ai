-- Corrige corrida no n8n ("Helô - base", nó "Mensagens pendentes"): o nó decidia
-- o que ainda faltava responder comparando max(id) de qualquer mensagem
-- não-lead. Quando a resposta de uma execução era gravada depois que o lead já
-- tinha mandado mensagem nova (LLM mais lento que os 8s de debounce), essa
-- resposta tardia avançava a fronteira sem ter respondido à mensagem nova,
-- travando o lead (quantas=0) para sempre. Aplicado em produção em 03/12/2026.

alter table public.mensagens
  add column if not exists respondeu_at_id bigint null;

comment on column public.mensagens.respondeu_at_id is
  'Para mensagens de resposta (remetente_tipo <> Lead): id da última mensagem do lead que esta resposta efetivamente respondeu (capturado por "Mensagens pendentes" no início da execução do n8n). Usado para achar a fronteira real de pendências, em vez de max(id) de qualquer resposta, que é vulnerável a corrida quando uma resposta atrasada "rouba" o lugar na fila.';

create index if not exists idx_mensagens_lead_respondeu_at_id
  on public.mensagens (lead_id, respondeu_at_id)
  where respondeu_at_id is not null;

-- Backfill: preenche a fronteira retroativa (última mensagem não-lead de cada
-- lead) replicando o comportamento antigo, para a nova consulta não tratar todo
-- o histórico como pendente no primeiro lead que escrever depois do deploy.
-- Rodado uma vez em produção; idempotente (só preenche onde está nulo).
update public.mensagens m
set respondeu_at_id = sub.max_resp_id
from (
  select lead_id, max(id) as max_resp_id
  from public.mensagens
  where remetente_tipo <> 'Lead'
  group by lead_id
) sub
where m.id = sub.max_resp_id
  and m.respondeu_at_id is null;
