-- Passo 1 da proposta "Helô usando o roteiro de templates do CRC" (24/12/2026).
-- Migration aplicada: helo_roteiro_templates_passo1.
-- Só ADICIONA campos novos em clinicas (nada lê esses campos ainda) e corrige o parcelamento do Dr. Gustavo.
-- Para desfazer: voltar parcelamento da clínica 40 para 20 e deixar usa_roteiro_templates = false.

alter table public.clinicas
  add column if not exists avaliacao_sinal_percentual smallint,
  add column if not exists chave_pix text,
  add column if not exists pix_favorecido text,
  add column if not exists desconto_a_vista_ate_pct smallint,
  add column if not exists usa_roteiro_templates boolean not null default false;

alter table public.clinicas
  add constraint clinicas_sinal_percentual_ck
    check (avaliacao_sinal_percentual is null or (avaliacao_sinal_percentual between 0 and 100)) not valid,
  add constraint clinicas_desconto_a_vista_ck
    check (desconto_a_vista_ate_pct is null or (desconto_a_vista_ate_pct between 0 and 100)) not valid;

alter table public.clinicas validate constraint clinicas_sinal_percentual_ck;
alter table public.clinicas validate constraint clinicas_desconto_a_vista_ck;

comment on column public.clinicas.avaliacao_sinal_percentual is 'Percentual da avaliação pago antecipadamente para reservar o horário (ex.: 50).';
comment on column public.clinicas.chave_pix is 'Chave Pix para o sinal da avaliação, como o CRC envia hoje no template MSG 05 Pitch.';
comment on column public.clinicas.pix_favorecido is 'Nome do favorecido que aparece no comprovante, para a Helô conferir. Preencher antes de ligar.';
comment on column public.clinicas.desconto_a_vista_ate_pct is 'Desconto máximo (%) permitido somente para pagamento à vista.';
comment on column public.clinicas.usa_roteiro_templates is 'Liga a seção do prompt que usa os templates do CRC. Começa desligado.';

-- Dados (clínica 39: só campos NOVOS; clínica 40: também parcelamento 20 -> 10).
update public.clinicas set avaliacao_sinal_percentual = 50, desconto_a_vista_ate_pct = 5,
  chave_pix = (select regexp_replace(tm.texto, '^.*[Cc]have [Pp]ix[^:]*:\s*', '') from public.template_mensagens tm
                where tm.template_id = 48 and tm.texto ilike '%chave pix%' limit 1)
where id = 39;

update public.clinicas set avaliacao_sinal_percentual = 50, desconto_a_vista_ate_pct = 5, parcelamento = 10,
  chave_pix = (select regexp_replace(tm.texto, '^.*[Cc]have [Pp]ix[^:]*:\s*', '') from public.template_mensagens tm
                where tm.template_id = 34 and tm.texto ilike '%chave pix%' limit 1)
where id = 40;
