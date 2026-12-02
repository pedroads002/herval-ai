-- Helô · registro de chamadas ao modelo (custo)
-- Aplicado em 02/12/2026 (migration helo_custo). Uma linha por resposta gerada
-- pelo LLM, gravada junto com a ficha (nó "Gravar ficha da conversa").
-- tokens_entrada / tokens_saida ficam nulos: o n8n só expõe os tokens exatos no
-- registro da execução (metadata.tracing do nó Supervisor1), fora do workflow.
-- Coletor exato: precisa de uma credencial da API do n8n (ver docs/PROGRESSO.md).
create table if not exists public.helo_custo (
  id bigserial primary key,
  criado_em timestamptz not null default now(),
  execucao_id text,
  lead_id integer not null references public.leads (id) on delete cascade,
  clinica_id integer,
  barrada boolean not null default false,
  mensagem_chars integer,
  resposta_chars integer,
  tokens_entrada integer,
  tokens_saida integer
);
create index if not exists helo_custo_dia_idx on public.helo_custo (criado_em);
create index if not exists helo_custo_lead_idx on public.helo_custo (lead_id, criado_em);
alter table public.helo_custo enable row level security;
revoke all on table public.helo_custo from anon, authenticated;
revoke all on sequence public.helo_custo_id_seq from anon, authenticated;
-- A view helo_custo_diario (dia, clínica, chamadas, leads, repetições barradas,
-- máximo de chamadas de um lead, tokens) foi criada na mesma migration.

-- Coletor de tokens: workflow n8n "Helô - Coletor de custo (tokens)" (id bmk9hjDlcwuixw6k),
-- a cada hora no minuto 7. Lê as linhas sem tokens dos últimos 4 dias, busca cada execução
-- na API do n8n (credencial "Helô Custos", tipo n8n API), soma metadata.tracing do nó
-- Supervisor1 e faz:
--   update public.helo_custo set tokens_entrada = $2, tokens_saida = $3
--    where execucao_id = $1 and tokens_entrada is null;
-- Execução já apagada do n8n (retenção) fica sem tokens; o resto é idempotente.
