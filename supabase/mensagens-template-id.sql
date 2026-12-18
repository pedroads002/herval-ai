-- ============================================================================
-- Registro de qual MODELO (template) o CRC usou em cada mensagem
-- 18/12/2026. Hoje `mensagens.regra` está vazia nas mensagens do CRC e não dá
-- para saber qual modelo saiu em cada envio (só por texto idêntico).
--
-- Colunas novas em `mensagens` (todas opcionais; mensagem escrita à mão fica
-- com `template_id` nulo):
--   template_id     qual modelo (templates.id). Se o modelo for apagado, a
--                   mensagem fica e o campo volta a nulo.
--   template_ordem  qual bolha do modelo (1, 2, 3...), já que um modelo tem
--                   várias mensagens em sequência.
--
-- Quem grava: o workflow do n8n `Helô - Envio de template pelo CRC`
-- (nó "Gravar bolha como Humano"). Mensagens digitadas pelo CRC, ou enviadas
-- pelo aplicativo do WhatsApp, continuam sem modelo.
--
-- Uso depois: comparar comparecimento por modelo, por exemplo
--   select t.nome, count(distinct m.lead_id) from mensagens m
--   join templates t on t.id = m.template_id group by 1;
--
-- Desfazer: remover as colunas template_id e template_ordem de `mensagens`
--   e o índice mensagens_template_id_idx.
-- ============================================================================

alter table public.mensagens
  add column if not exists template_id integer references public.templates(id) on delete set null,
  add column if not exists template_ordem smallint;

comment on column public.mensagens.template_id is
  'Modelo (templates.id) que originou a mensagem, quando enviada pelo botao Modelos do chat. Nulo = texto livre ou fora do painel.';
comment on column public.mensagens.template_ordem is
  'Posicao da bolha dentro do modelo (1, 2, 3...). Nulo quando nao veio de modelo.';

create index if not exists mensagens_template_id_idx
  on public.mensagens (template_id) where template_id is not null;
