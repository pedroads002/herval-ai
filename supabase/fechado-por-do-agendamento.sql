-- ============================================================================
-- Herval AI · quem fechou o agendamento (IA × CRC), sem chute
--
-- Problema: `fechado_por` era `not null default 'CRC'`. A Helô (n8n) grava 'IA'
-- de propósito, mas o painel nunca gravava nada: toda consulta marcada por
-- gente caía em 'CRC' pelo default, inclusive as da equipe Herval. O 'CRC'
-- antigo, então, não prova que a CRC fechou.
--
-- Regra (Pedro, 03/12/2026):
--   · acesso ADM (equipe Herval) conta como IA; na tela de chat do Atendimento
--     o ADM escolhe IA ou CRC, obrigatório;
--   · acesso de cliente grava CRC (a equipe do cliente é a CRC) e nem vê a escolha;
--   · nulo = "não informado". Sem default: nada mais vira CRC por omissão.
--
-- Regra de corte: tudo que já estava como 'CRC' em 03/12/2026 vira nulo, porque
-- veio do default e ninguém escolheu. O 'IA' fica: só a Helô o gravava, e de
-- forma explícita.
--
-- Repetível: rodar de novo não muda nada além do que já foi feito.
-- ============================================================================
alter table public.agendamentos
  alter column fechado_por drop default,
  alter column fechado_por drop not null;

-- O check existente (`fechado_por in ('IA','CRC')`) já aceita nulo.

update public.agendamentos
   set fechado_por = null
 where fechado_por = 'CRC'
   and criado_em < timestamptz '2026-12-03 01:10:00+00';

comment on column public.agendamentos.fechado_por is
  'Quem fechou o agendamento: IA (Helo, ou acesso ADM da Herval) ou CRC (equipe do cliente). Nulo = nao informado (antes de 03/12/2026 o painel nao registrava e o banco preenchia CRC por padrao).';

-- Rede de proteção: o painel (usuário logado) nunca grava sem dizer quem fechou.
-- A conexão direta do n8n (sem auth.uid) continua livre para gravar 'IA'.
create or replace function public.exigir_fechado_por()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and new.fechado_por is null then
    raise exception 'Informe quem fechou o agendamento (IA ou CRC).';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_exigir_fechado_por on public.agendamentos;
create trigger trg_exigir_fechado_por
  before insert on public.agendamentos
  for each row execute function public.exigir_fechado_por();

-- ============================================================================
-- Complemento (03/12/2026): dedução por evidência, e marcada como dedução.
-- Dos 20 "não informado", 18 tinham um HUMANO como último remetente (Humano ou
-- IA) antes da marcação, e 1 tinha a IA; 1 não tinha mensagem. Os 18 viraram
-- CRC com `fechado_por_inferido = true` (dá para separar de registro de verdade);
-- os outros 2 seguem "não informado".
-- ============================================================================
alter table public.agendamentos
  add column if not exists fechado_por_inferido boolean not null default false;

with alvo as (
  select a.id from public.agendamentos a
   where a.fechado_por is null
     and (select m.remetente_tipo from public.mensagens m
           where m.lead_id = a.lead_id and m.criado_em <= a.criado_em
             and m.remetente_tipo in ('Humano', 'IA')
           order by m.criado_em desc limit 1) = 'Humano'
)
update public.agendamentos a
   set fechado_por = 'CRC', fechado_por_inferido = true
  from alvo where a.id = alvo.id;
