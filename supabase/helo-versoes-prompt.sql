-- Helô · versões do prompt (detector automático). Aplicado em 16/12/2026
-- (migration helo_versoes_prompt). Espelho versionado; o banco é a fonte.
--
-- helo_versoes_prompt: cada texto distinto do System Message do nó Supervisor1
--   (workflow Helô - base), identificado por hash SHA-256. `versao` é o número
--   amigável (1, 2, 3...). Guarda o texto inteiro, para comparar e recuperar.
-- helo_versao_ativa_log: uma linha a cada vez que a versão EM USO muda (inclusive
--   quando se volta a um texto antigo). Para saber a versão de uma resposta, pegar
--   a última linha com detectado_em <= criado_em da resposta.
--
-- Quem grava: workflow n8n "Helô - Detector de versão do prompt" (tMb7y3cmTV7rAubd),
-- a cada 10 min, só quando a versão lida do Helô - base é a publicada.
-- Sem políticas de RLS: só o n8n (dono) lê e escreve, como helo_custo e helo_memoria.
create table if not exists public.helo_versoes_prompt (
  id bigserial primary key,
  versao integer not null unique,
  hash text not null unique,
  texto text not null,
  tamanho_chars integer not null,
  primeira_vez_em timestamptz not null default now(),
  nota text
);

create table if not exists public.helo_versao_ativa_log (
  id bigserial primary key,
  versao_id bigint not null references public.helo_versoes_prompt (id),
  workflow_version_id text,
  detectado_em timestamptz not null default now()
);
create index if not exists helo_versao_ativa_log_quando_idx on public.helo_versao_ativa_log (detectado_em desc);

alter table public.helo_versoes_prompt enable row level security;
alter table public.helo_versao_ativa_log enable row level security;
revoke all on table public.helo_versoes_prompt from anon, authenticated;
revoke all on table public.helo_versao_ativa_log from anon, authenticated;
revoke all on sequence public.helo_versoes_prompt_id_seq from anon, authenticated;
revoke all on sequence public.helo_versao_ativa_log_id_seq from anon, authenticated;
