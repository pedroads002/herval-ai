-- Migration helo_roteiro_aviso_e_parada_no_horario (aplicada em 24/12/2026, com OK do dono).
-- Rollback: alter table public.clinicas drop column numero_aviso_atendente, drop column roteiro_para_no_horario;
alter table public.clinicas
  add column if not exists numero_aviso_atendente text,
  add column if not exists roteiro_para_no_horario boolean not null default false;

comment on column public.clinicas.numero_aviso_atendente is
  'Numero de WhatsApp (so digitos, com 55) que recebe o aviso quando a Helo envia o template MSG 04 Horario no roteiro do CRC.';
comment on column public.clinicas.roteiro_para_no_horario is
  'Quando true (e usa_roteiro_templates true), a Helo para depois do template MSG 04 Horario: avisa o atendente e fica em silencio ate o humano assumir. Desligar quando a agenda do Google estiver conectada.';

update public.clinicas
   set numero_aviso_atendente = '5561984188473',
       roteiro_para_no_horario = true
 where id in (39, 40);
