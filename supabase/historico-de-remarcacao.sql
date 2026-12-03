-- ============================================================================
-- Herval AI · histórico de remarcação da consulta
--
-- Remarcar muda o MESMO registro de `agendamentos` (e o mesmo evento do Google
-- Agenda); nunca cria uma segunda consulta. O que muda aqui é que o horário
-- antigo deixa de se perder: cada remarcação vira uma linha desta tabela.
--
-- Quem grava é um gatilho em `agendamentos`, e não o painel nem o n8n, para que
-- as duas pontas (a Helô pelo n8n e a equipe pelo painel) registrem do mesmo
-- jeito e ninguém precise lembrar. Só entra remarcação de consulta ainda
-- "Agendada": mudar o desfecho (compareceu, faltou, cancelou) não é remarcar.
--
-- Origem: `auth.uid()` preenchido = alguém da equipe pelo painel ("CRC");
-- vazio = conexão direta do n8n ("IA").
--
-- Repetível: rodar de novo não recria nem apaga nada.
-- ============================================================================
create table if not exists public.agendamento_remarcacoes (
  id               bigint generated always as identity primary key,
  agendamento_id   bigint not null references public.agendamentos(id) on delete cascade,
  lead_id          integer not null,
  data_anterior    date,
  hora_anterior    time,
  profissional_anterior_id integer,
  unidade_anterior_id      integer,
  data_nova        date,
  hora_nova        time,
  profissional_novo_id     integer,
  unidade_nova_id          integer,
  origem           text not null check (origem in ('IA', 'CRC')),
  autor_id         uuid,
  criado_em        timestamptz not null default now()
);

create index if not exists agendamento_remarcacoes_por_consulta
  on public.agendamento_remarcacoes (agendamento_id, criado_em desc);

alter table public.agendamento_remarcacoes enable row level security;

drop policy if exists "le_a_propria_operacao" on public.agendamento_remarcacoes;
create policy "le_a_propria_operacao" on public.agendamento_remarcacoes
  for select to authenticated
  using (eh_herval_admin() or lead_na_operacao(lead_id));

-- Sem política de insert, update ou delete: histórico não se edita à mão.
revoke all on public.agendamento_remarcacoes from anon;
revoke insert, update, delete, truncate on public.agendamento_remarcacoes from authenticated;

create or replace function public.registrar_remarcacao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'Agendada' and new.status = 'Agendada'
     and (old.data_consulta, old.hora_consulta, old.profissional_id, old.unidade_id)
         is distinct from
         (new.data_consulta, new.hora_consulta, new.profissional_id, new.unidade_id)
  then
    insert into public.agendamento_remarcacoes
      (agendamento_id, lead_id,
       data_anterior, hora_anterior, profissional_anterior_id, unidade_anterior_id,
       data_nova, hora_nova, profissional_novo_id, unidade_nova_id,
       origem, autor_id)
    values
      (new.id, new.lead_id,
       old.data_consulta, old.hora_consulta, old.profissional_id, old.unidade_id,
       new.data_consulta, new.hora_consulta, new.profissional_id, new.unidade_id,
       case when auth.uid() is null then 'IA' else 'CRC' end, auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists trg_registrar_remarcacao on public.agendamentos;
create trigger trg_registrar_remarcacao
  after update on public.agendamentos
  for each row execute function public.registrar_remarcacao();

-- ----------------------------------------------------------------------------
-- Sincronização feita pela Helô (03/12/2026)
--
-- Remarcação feita pela equipe no painel (origem 'CRC') fica pendente até o
-- workflow `Helô - Sincronizar remarcação do painel` (n8n, a cada 3 min)
-- atualizar o evento do Google Agenda e enviar o template de reagendamento ao
-- lead. `sincronizada_em` marca o que já foi resolvido; `sincronizacao_erro`,
-- o motivo quando não deu.
-- ----------------------------------------------------------------------------
alter table public.agendamento_remarcacoes
  add column if not exists sincronizada_em timestamptz,
  add column if not exists sincronizacao_erro text;

create index if not exists agendamento_remarcacoes_pendentes
  on public.agendamento_remarcacoes (id)
  where origem = 'CRC' and sincronizada_em is null;
