-- Helô · avaliações automáticas de conversas (passo 3, PILOTO). Aplicado em 16/12/2026
-- (migration helo_avaliacoes). Espelho versionado; o banco é a fonte.
-- Uma linha por conversa avaliada pelo "auditor" (modelo de IA) com a matriz de 15 critérios e as
-- falhas críticas da skill crc-senior (references/16). Só o n8n escreve e lê (RLS ligado, sem política).
-- Quem grava: workflow n8n "Helô - Auditor de conversas (piloto)" (qhoDN4bopKN8s71z), manual, NÃO publicado.
-- As conversas vão à OpenAI SEM nome e SEM telefone (anonimização feita no SQL do workflow).
create table if not exists public.helo_avaliacoes (
  id bigserial primary key,
  lead_id integer not null references public.leads (id) on delete cascade,
  clinica_id integer,
  origem text not null default 'piloto',
  avaliado_em timestamptz not null default now(),
  modelo_avaliador text,
  versao_prompt_id bigint references public.helo_versoes_prompt (id),
  mensagens_total integer,
  mensagens_helo integer,
  resultado_sistema text,
  resultado_conversa text,
  falhas_criticas jsonb not null default '[]'::jsonb,
  notas jsonb not null default '[]'::jsonb,
  notas_validas integer,
  notas_sem_prova integer,
  media numeric(4,2),
  menor_criterio integer,
  classe text,
  resumo text,
  tokens_entrada integer,
  tokens_saida integer,
  revisao_humana text,
  revisado_por text,
  revisado_em timestamptz,
  ficha_bruta jsonb
);
create index if not exists helo_avaliacoes_lead_idx on public.helo_avaliacoes (lead_id, avaliado_em desc);
alter table public.helo_avaliacoes enable row level security;
revoke all on table public.helo_avaliacoes from anon, authenticated;
revoke all on sequence public.helo_avaliacoes_id_seq from anon, authenticated;
