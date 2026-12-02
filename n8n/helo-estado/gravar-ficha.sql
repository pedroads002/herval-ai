with ficha as (
  insert into public.helo_estado as e
    (lead_id, situacao_agendamento, horarios_oferecidos, oferecido_em, agenda_consultada_em, agenda_ok, acoes, ultima_resposta, atualizado_em)
  values ($1::int, $2::text, $3::jsonb, nullif($4::text, '')::timestamptz, nullif($5::text, '')::timestamptz, $6::boolean, $7::jsonb, $8::text, now())
  on conflict (lead_id) do update set
    situacao_agendamento = excluded.situacao_agendamento,
    horarios_oferecidos = excluded.horarios_oferecidos,
    oferecido_em = coalesce(excluded.oferecido_em, e.oferecido_em),
    agenda_consultada_em = coalesce(excluded.agenda_consultada_em, e.agenda_consultada_em),
    agenda_ok = excluded.agenda_ok,
    acoes = excluded.acoes,
    ultima_resposta = excluded.ultima_resposta,
    atualizado_em = now()
  returning lead_id
), tarefa as (
  -- Repetição barrada: a pessoa ficou sem resposta, então a equipe assume.
  -- Mesma guarda dos outros inserts de tarefa: não abre uma segunda enquanto houver Pendente.
  insert into public.tarefas (lead_id, tipo, regra, acao_sugerida, prazo_em_minutos)
  select $1::int, 'alerta-humano', 'Helô travada - repetição barrada', $10::text, 30
   where $9::boolean
     and not exists (
       select 1 from public.tarefas
        where lead_id = $1::int and regra = 'Helô travada - repetição barrada' and status = 'Pendente')
  returning id
), custo as (
  -- Uma linha por resposta gerada pelo modelo: conta chamadas por lead e por dia
  -- (é o que explica um pico de gasto). Tokens exatos só pelo coletor (futuro).
  insert into public.helo_custo (execucao_id, lead_id, clinica_id, barrada, mensagem_chars, resposta_chars)
  select $11::text, $1::int, (select clinica_id from public.leads where id = $1::int), $9::boolean, $12::int, $13::int
  returning id
)
select lead_id from ficha;
