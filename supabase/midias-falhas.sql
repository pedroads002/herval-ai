-- Falhas do arquivamento de mídia no R2 (workflow n8n
-- "Helô - Arquivar mídias em segundo plano", id VvyNvKaW0hPdxOUh).
--
-- Serve para NÃO tentar para sempre o que a Evolution já apagou ("Message not
-- found" = permanente) e para espaçar as tentativas das falhas passageiras
-- (no máximo 8, com 30 min entre elas). Só o n8n escreve (credencial Postgres
-- direta); nenhum usuário do painel lê ou escreve aqui: RLS ligado, sem política.
--
-- Já aplicada em produção como a migration `midias_falhas`.
--
-- Desfazer:
--   drop table public.midias_falhas;

create table if not exists public.midias_falhas (
  mensagem_id bigint primary key references public.mensagens(id) on delete cascade,
  tentativas integer not null default 1,
  motivo text,
  permanente boolean not null default false,
  ultima_em timestamptz not null default now()
);

alter table public.midias_falhas enable row level security;
