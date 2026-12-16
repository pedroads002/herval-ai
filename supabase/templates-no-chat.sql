-- Templates: "disponível no chat" separado de "usado nas automações".
--
-- Até aqui, `templates.ativo` fazia as duas coisas. Nas categorias do sistema
-- (as que a Helô e os lembretes leem pela `chave`) só pode haver UM ativo por
-- clínica+categoria, porque o n8n escolhe o ativo com `limit 1` e sem ordem:
-- com vários, ele passaria a escolher um ao acaso.
--
-- `no_chat` é a segunda marca: o template aparece em "Modelos", no chat, e
-- pode haver quantos se quiser, em qualquer categoria. O workflow do n8n NÃO
-- lê esta coluna e não precisa mudar.
--
-- Chat mostra: `ativo OR no_chat`.
--
-- Desfazer:
--   alter table public.templates drop column no_chat;

alter table public.templates
  add column if not exists no_chat boolean not null default false;

-- Quem já está ativo hoje continua aparecendo no chat, exatamente como antes.
update public.templates set no_chat = true where ativo = true and no_chat = false;
