-- Duração da consulta sem padrão (aplicado em 02/12/2026, migration
-- especialidades_duracao_sem_padrao). Cada clínica e cada procedimento tem a
-- sua duração: a coluna continua obrigatória, mas deixou de nascer com 40.
-- Quem cadastra um procedimento precisa informar o tempo (o formulário do
-- painel já chega com o campo vazio). Os procedimentos já cadastrados mantêm o
-- valor que têm; os 40 do catálogo inicial são provisórios e devem ser
-- revisados por clínica antes de a Helô atendê-los.
alter table public.especialidades alter column duracao_minutos drop default;
