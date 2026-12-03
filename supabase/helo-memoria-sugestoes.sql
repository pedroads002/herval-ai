-- ============================================================================
-- Herval AI · a Helô passa a ANOTAR o que acertou e o que errou
--
-- Antes, a memória (`helo_memoria`) só crescia quando alguém escrevia à mão.
-- Esta função olha os resultados reais e grava candidatos com status
-- 'sugerida'. Sugestão NUNCA entra no prompt (a leitura filtra 'aprovada'),
-- então não gera custo de tokens nem deixa a Helô aprender com o próprio erro:
-- quem aprova é uma pessoa, por SQL. A função usa só o banco, sem modelo.
--
-- Sinais (todos por lead, sem nome nem dado pessoal; só ids):
--   · acerto: consulta fechada pela Helô e o paciente compareceu;
--   · a revisar: consulta fechada pela Helô e o paciente faltou;
--   · a revisar: resposta repetida barrada 2 vezes ou mais no mesmo lead.
-- Repetível: o título é único por clínica e lead, então rodar de novo não duplica.
--
-- Aprovar:  update helo_memoria set status='aprovada', titulo=..., texto=...,
--             aprovado_por='Pedro', aprovado_em=now() where id=...;
-- Descartar: update helo_memoria set status='arquivada' where id=...;
-- Lista para revisar: select * from helo_memoria_para_revisar;
-- ============================================================================
create or replace function public.helo_memoria_coletar()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  novas integer := 0;
  n integer;
begin
  insert into helo_memoria (clinica_id, tipo, titulo, texto, evidencia, status, origem)
  select l.clinica_id, 'boa_pratica',
         'Acerto: lead ' || a.lead_id || ' agendado pela Helô e compareceu',
         'Consulta fechada pela Helô e o paciente compareceu. Revisar a conversa do lead ' || a.lead_id ||
         ' para ver o que funcionou antes de virar regra.',
         jsonb_build_object('lead_id', a.lead_id, 'agendamento_id', a.id, 'sinal', 'compareceu'),
         'sugerida', 'automatica'
    from agendamentos a join leads l on l.id = a.lead_id
   where a.fechado_por = 'IA' and a.status = 'Compareceu'
  on conflict do nothing;
  get diagnostics n = row_count; novas := novas + n;

  insert into helo_memoria (clinica_id, tipo, titulo, texto, evidencia, status, origem)
  select l.clinica_id, 'erro_a_evitar',
         'A revisar: lead ' || a.lead_id || ' agendado pela Helô e faltou',
         'Consulta fechada pela Helô e o paciente faltou. Revisar a conversa do lead ' || a.lead_id ||
         ' para ver se faltou confirmação ou compromisso antes de virar regra.',
         jsonb_build_object('lead_id', a.lead_id, 'agendamento_id', a.id, 'sinal', 'faltou'),
         'sugerida', 'automatica'
    from agendamentos a join leads l on l.id = a.lead_id
   where a.fechado_por = 'IA' and a.status = 'Faltou'
  on conflict do nothing;
  get diagnostics n = row_count; novas := novas + n;

  insert into helo_memoria (clinica_id, tipo, titulo, texto, evidencia, status, origem)
  select l.clinica_id, 'erro_a_evitar',
         'A revisar: resposta repetida barrada no lead ' || e.lead_id,
         'A guarda barrou ' || (e.acoes->>'repeticoes_barradas') || ' respostas repetidas no lead ' || e.lead_id ||
         '. Revisar a conversa para ver o que levou a Helô a repetir.',
         jsonb_build_object('lead_id', e.lead_id, 'sinal', 'repeticao_barrada',
                            'vezes', (e.acoes->>'repeticoes_barradas')::int),
         'sugerida', 'automatica'
    from helo_estado e join leads l on l.id = e.lead_id
   where coalesce((e.acoes->>'repeticoes_barradas')::int, 0) >= 2
  on conflict do nothing;
  get diagnostics n = row_count; novas := novas + n;

  return novas;
end;
$$;

revoke all on function public.helo_memoria_coletar() from public, anon, authenticated;

create or replace view public.helo_memoria_para_revisar as
select id, clinica_id, tipo, titulo, evidencia->>'sinal' as sinal,
       (evidencia->>'lead_id')::int as lead_id, criado_em
  from public.helo_memoria
 where status = 'sugerida' and origem = 'automatica'
 order by criado_em desc, id desc;
revoke all on public.helo_memoria_para_revisar from public, anon, authenticated;
