-- ============================================================================
-- Herval AI · ficha de estado da conversa da Helô
--
-- >>> EXECUTADO em 01/12/2026 no projeto tzwekmdtplstscmwtvsj (helo-herval-ai-v2).
-- >>> É repetível: rodar de novo não recria nada e não apaga nada.
-- ============================================================================
--
-- Por que existe: a memória de chat da Helô (`n8n_chat_histories`) guarda só
-- as falas. Ela não guarda o que a Helô FEZ: que consultou a agenda, quais
-- horários ofereceu, que o lead escolheu um, que o agendamento foi gravado,
-- que o endereço já foi enviado. Sem isso, um "Sim" do lead vira pergunta nova
-- e a conversa entra em loop ("só para eu deixar tudo certinho… correto?").
--
-- Esta tabela é o registro do sistema, uma linha por lead. O workflow
-- `Helô - base` a lê antes de cada resposta, a injeta no prompt como fato, e a
-- atualiza depois. Quem escreve é só o n8n; o painel não lê nem grava aqui.
--
-- `situacao_agendamento` é só o que a Helô registrou. A verdade sobre consulta
-- marcada continua sendo `agendamentos`: o n8n lê as duas e prevalece a última.
-- ============================================================================

create table if not exists public.helo_estado (
  lead_id integer primary key references public.leads(id) on delete cascade,

  -- nenhum | oferecido | agendado | falhou
  situacao_agendamento text not null default 'nenhum'
    check (situacao_agendamento in ('nenhum', 'oferecido', 'agendado', 'falhou')),

  -- Horários que a Helô ofereceu na última oferta: [{iso, rotulo}].
  horarios_oferecidos jsonb not null default '[]'::jsonb,
  oferecido_em timestamptz,

  -- Última consulta à agenda do Google feita pelo fluxo, e se ela respondeu.
  agenda_consultada_em timestamptz,
  agenda_ok boolean,

  -- Horário que o lead escolheu e o agendamento que saiu dele.
  horario_escolhido jsonb,
  agendamento_id integer,

  -- Coisas já ditas ou enviadas, com a hora: {endereco_enviado: ts, cortesia_explicada: ts, ...}.
  acoes jsonb not null default '{}'::jsonb,

  -- Última resposta que saiu, para barrar repetição.
  ultima_resposta text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Mesma tranca de `n8n_chat_histories`: RLS ligada, nenhuma política, nenhuma
-- permissão para a chave pública. O n8n entra pela conexão direta do banco.
alter table public.helo_estado enable row level security;
revoke all on public.helo_estado from anon, authenticated;
