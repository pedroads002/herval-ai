-- ETAPA 4 da proteção da agenda — a trava no banco passa a RECUSAR.
-- STATUS: APLICADO em 17/12/2026 (migration agenda_trigger_trava, com OK do dono) depois de
-- 0 violações no modo sombra em 48h. Teste de regressão rodou na clínica 28 e passou (5 de 5 +
-- atualização de lembrete). Na migration, os gatilhos foram criados com `create or replace trigger`.
--
-- É a última barreira. As anteriores: Helô (nós "Régua da agenda" no n8n) e
-- painel (conferirRegraDaAgenda). Aqui pega o que escapar delas: SQL direto,
-- integrações futuras, qualquer caminho novo.
--
-- Regras de segurança do gatilho:
--  * Só dispara em consulta "Agendada" com hora, quando é INSERT ou quando
--    data, hora ou status MUDAM de fato (atualizar lembrete, aviso ou google_event_id
--    não dispara; cancelar, compareceu e faltou também não).
--  * Só recusa com motivo explícito da régua. Se a conferência der erro interno,
--    DEIXA PASSAR (a Helô e o painel já conferiram antes): a trava nunca vira
--    a causa de uma consulta perdida por defeito dela mesma.
--  * A mensagem da recusa começa com AGENDA_FORA_DA_REGRA:<motivo>.
--  * Clínica sem regra de agenda cadastrada: a régua devolve null, nada recusa.
--
-- Desfazer: drop trigger trg_agenda_trava_ins on public.agendamentos;
--           drop trigger trg_agenda_trava_upd on public.agendamentos;
--           drop function public.trg_agenda_trava();

create or replace function public.trg_agenda_trava()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clinica integer;
  v_dur     integer;
  v_motivo  text := null;
begin
  begin
    select l.clinica_id into v_clinica from public.leads l where l.id = new.lead_id;
    if v_clinica is not null then
      v_dur := coalesce(
        (select e.duracao_minutos from public.especialidades e where e.id = new.especialidade_id),
        (select min(e2.duracao_minutos)
           from public.clinica_especialidades ce
           join public.especialidades e2 on e2.id = ce.especialidade_id
          where ce.clinica_id = v_clinica),
        60);
      v_motivo := public.agenda_horario_valido(
        v_clinica,
        (new.data_consulta + new.hora_consulta) at time zone 'America/Sao_Paulo',
        v_dur);
    end if;
  exception when others then
    v_motivo := null;  -- falha interna da conferência: não recusa
  end;

  if v_motivo is not null then
    raise exception 'AGENDA_FORA_DA_REGRA:%', v_motivo
      using errcode = 'P0001',
            hint = 'Horário fora da regra da agenda da clínica (dia, expediente, almoço ou dia fechado).';
  end if;

  return new;
end;
$$;

revoke all on function public.trg_agenda_trava() from public, anon, authenticated;

-- BEFORE, para recusar antes de gravar. Dois gatilhos porque OLD só existe no UPDATE.
drop trigger if exists trg_agenda_trava_ins on public.agendamentos;
create trigger trg_agenda_trava_ins
  before insert on public.agendamentos
  for each row
  when (new.status = 'Agendada' and new.hora_consulta is not null)
  execute function public.trg_agenda_trava();

drop trigger if exists trg_agenda_trava_upd on public.agendamentos;
create trigger trg_agenda_trava_upd
  before update of data_consulta, hora_consulta, status
  on public.agendamentos
  for each row
  when (
    new.status = 'Agendada' and new.hora_consulta is not null
    and (old.data_consulta is distinct from new.data_consulta
         or old.hora_consulta is distinct from new.hora_consulta
         or old.status is distinct from new.status)
  )
  execute function public.trg_agenda_trava();

-- O gatilho do modo sombra (trg_agenda_sombra) continua; passa a registrar só o
-- que a trava não pegou. Remover quando o dono quiser.

-- ---------------------------------------------------------------------------
-- TESTE DE REGRESSÃO (rodar DEPOIS de aplicar; tudo é desfeito no fim, na
-- clínica de teste 28 com regra temporária; nunca toca a clínica 39):
--
-- do $$
-- declare v_lead int; v_un int; r text := '';
-- begin
--   update clinicas set agenda_dias_semana='{1,2,3,4,5}', agenda_hora_inicio='09:30',
--     agenda_hora_fim='18:00', agenda_intervalo_inicio='12:00', agenda_intervalo_fim='13:00' where id=28;
--   select id into v_un from unidades where clinica_id=28 limit 1;
--   insert into leads (clinica_id, nome) values (28,'TESTE TRAVA') returning id into v_lead;
--   -- (data, hora, deve_recusar)
--   for c in select * from (values ('2026-12-19'::date,'10:00'::time,true),   -- sábado
--                                  ('2026-12-22','12:30',true),                -- almoço
--                                  ('2026-12-22','17:30',true),                -- estoura 18h
--                                  ('2026-12-22','08:00',true),                -- antes de abrir
--                                  ('2026-12-22','10:00',false)) t(d,h,esperado) loop
--     begin
--       insert into agendamentos (lead_id, unidade_id, data_consulta, hora_consulta, status)
--         values (v_lead, v_un, c.d, c.h, 'Agendada');
--       r := r || c.d||' '||c.h||' -> PASSOU (esperado '||case when c.esperado then 'RECUSA' else 'PASSAR' end||E')\n';
--     exception when others then
--       r := r || c.d||' '||c.h||' -> RECUSADO '||sqlerrm||' (esperado '||case when c.esperado then 'RECUSA' else 'PASSAR' end||E')\n';
--     end;
--   end loop;
--   -- atualizar só lembrete NÃO pode ser recusado:
--   update agendamentos set lembrete_24h_enviado_em = now() where lead_id=v_lead;
--   r := r || 'update de lembrete: ok';
--   raise exception E'RESULTADO_TESTE:\n%', r;   -- desfaz tudo
-- end $$;
