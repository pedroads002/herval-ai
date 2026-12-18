select
  e.situacao_agendamento, e.horarios_oferecidos, e.oferecido_em, e.horario_escolhido,
  e.acoes, e.ultima_resposta, e.agenda_consultada_em,
  (select coalesce(json_agg(t.texto order by t.criado_em desc), '[]'::json) from (
     select texto, criado_em from public.mensagens
      where lead_id = $1::int and remetente_tipo = 'IA' and btrim(coalesce(texto, '')) <> ''
      order by criado_em desc limit 4) t) as ultimas_ia,
  -- Memória enxuta de propósito (custo por resposta): só título e texto, nunca o exemplo.
  -- Limites separados, iguais para toda clínica: até 6 regras gerais + até 6 da clínica
  -- (máximo 12). O que o prompt ou o código já garantem não entra aqui.
  (select coalesce(json_agg(x.j order by x.ord), '[]'::json) from (
     select json_build_object('tipo', y.tipo, 'titulo', y.titulo, 'texto', y.texto, 'clinica', y.clinica_id) as j,
            row_number() over (order by (y.clinica_id is null) desc, y.tipo, y.id) as ord
       from (
         select m.*, row_number() over (partition by (m.clinica_id is null) order by m.tipo, m.id) as pos
           from public.helo_memoria m
          where m.status = 'aprovada'
            and (m.clinica_id is null or m.clinica_id = (select clinica_id from public.leads where id = $1::int))
       ) y
      where y.pos <= 6) x) as memoria,
  (select row_to_json(a) from (
     select id, data_consulta::text as data_consulta, hora_consulta::text as hora_consulta, status
       from public.agendamentos
      where lead_id = $1::int and status = 'Agendada'
        and data_consulta >= (now() at time zone 'America/Sao_Paulo')::date
      order by data_consulta, hora_consulta limit 1) a) as agendamento_ativo
from (select $1::int as lead_id) l
left join public.helo_estado e on e.lead_id = l.lead_id;
