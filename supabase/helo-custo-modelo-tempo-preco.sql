-- Helô · custo estimado em dólar, modelo em uso e tempo de resposta.
-- Aplicado em 16/12/2026 (migration helo_custo_modelo_tempo_preco). Espelho versionado; o banco é a fonte.
-- Só acrescenta: nada é apagado e as colunas antigas continuam iguais.

-- Modelo em uso: o workflow "Helô - Detector de versão do prompt" (tMb7y3cmTV7rAubd) anota
-- o modelo ligado ao Supervisor1 a cada mudança de versão OU de modelo.
alter table public.helo_versao_ativa_log add column if not exists modelo text;

-- Tempo do Supervisor1 em ms; o "Helô - Coletor de custo (tokens)" (bmk9hjDlcwuixw6k) preenche
-- junto com os tokens, daqui para frente (respostas antigas ficam sem tempo).
alter table public.helo_custo add column if not exists tempo_ms integer;

-- Preço EFETIVO por milhão de tokens (entrada + saída juntos), calibrado pela fatura da OpenAI.
-- Já embute o efeito do cache, que o n8n não informa por resposta. É ESTIMATIVA.
-- Para atualizar: inserir uma linha nova com a vigência (a mais recente <= o dia vale).
create table if not exists public.helo_precos (
  id bigserial primary key,
  vigencia_de date not null,
  usd_por_milhao_tokens numeric(10,4) not null check (usd_por_milhao_tokens > 0),
  origem text not null,
  criado_em timestamptz not null default now()
);
alter table public.helo_precos enable row level security;
revoke all on table public.helo_precos from anon, authenticated;
revoke all on sequence public.helo_precos_id_seq from anon, authenticated;

-- Primeira linha: 0,3056 = US$ 6,76 / (21.833.178 + 285.787) tokens, fatura de 01 a 16/12/2026.
-- insert into public.helo_precos (vigencia_de, usd_por_milhao_tokens, origem)
--   values ('2026-12-01', 0.3056, 'Calibrado pela fatura da OpenAI de 01/12 a 16/12/2026 (gpt-5.4-mini). ESTIMATIVA.');

-- helo_custo_diario ganhou a coluna custo_usd_estimado (no fim da lista):
--   round(sum((tokens_entrada + tokens_saida) * preço vigente no dia / 1.000.000), 4)
-- A definição completa está no banco (pg_get_viewdef('public.helo_custo_diario')).
