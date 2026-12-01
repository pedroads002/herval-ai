with est as (
  insert into public.helo_estado as e
    (lead_id, situacao_agendamento, horario_escolhido, agendamento_id, horarios_oferecidos, atualizado_em)
  values ($1::int, $2::text, $3::jsonb, nullif($4::int, 0), '[]'::jsonb, now())
  on conflict (lead_id) do update set
    situacao_agendamento = excluded.situacao_agendamento,
    horario_escolhido = excluded.horario_escolhido,
    agendamento_id = coalesce(excluded.agendamento_id, e.agendamento_id),
    horarios_oferecidos = case when excluded.situacao_agendamento = 'falhou'
                               then e.horarios_oferecidos else '[]'::jsonb end,
    atualizado_em = now()
  returning lead_id
), mem as (
  insert into public.n8n_chat_histories (session_id, message)
  select $5::text, v.m
    from (values
      (1, jsonb_build_object('type', 'human', 'content', $6::text, 'additional_kwargs', '{}'::jsonb, 'response_metadata', '{}'::jsonb)),
      (2, jsonb_build_object('type', 'ai', 'content', $7::text, 'additional_kwargs', '{}'::jsonb, 'response_metadata', '{}'::jsonb))
    ) as v(o, m)
   where $7::text <> '' and $6::text <> ''
   order by v.o
  returning id
)
select (select lead_id from est) as lead_id, (select count(*) from mem) as memoria;
