-- Teste da IA: cenários editáveis por clínica (23/12/2026). Aditivo.
--
-- Antes a tela "Teste da IA" lia 4 conversas fixas de um arquivo de código
-- (src/data/testeIa.ts), com dados inventados e frases que a Helô nunca pode
-- dizer. Agora os cenários moram no banco, e só a equipe Herval (ADM) lê e grava.
--
-- teste_ia_cenarios.clinica_id nulo = MODELO (vale como ponto de partida para
-- qualquer clínica; é copiado para uma clínica antes de ser usado).
-- Nas mensagens, marcadores entre chaves ({clinica}, {endereco}, {profissional},
-- {formas_de_pagamento}, {parcelamento}, {horario_de_atendimento}, {cidade},
-- {avaliacao_valor}) são trocados pelos dados cadastrados da clínica na hora de
-- mostrar. Nada é enviado a lead real e nenhuma IA é chamada.
--
-- Rollback: nada depende destas tabelas fora da tela Teste da IA.

create table if not exists public.teste_ia_cenarios (
  id bigint generated always as identity primary key,
  clinica_id integer references public.clinicas(id),
  nome text not null,
  descricao text not null default '',
  ativo boolean not null default true,
  ordem integer not null default 0,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.teste_ia_mensagens (
  id bigint generated always as identity primary key,
  cenario_id bigint not null references public.teste_ia_cenarios(id),
  ordem integer not null default 0,
  autor text not null check (autor in ('Lead', 'IA', 'Humano', 'Sistema')),
  texto text not null,
  fonte text
);

create index if not exists teste_ia_cenarios_clinica_idx on public.teste_ia_cenarios (clinica_id);
create index if not exists teste_ia_mensagens_cenario_idx on public.teste_ia_mensagens (cenario_id, ordem);

alter table public.teste_ia_cenarios enable row level security;
alter table public.teste_ia_mensagens enable row level security;

create policy "Herval gerencia cenarios do teste da IA" on public.teste_ia_cenarios
  for all using (public.eh_herval_admin()) with check (public.eh_herval_admin());

create policy "Herval gerencia mensagens do teste da IA" on public.teste_ia_mensagens
  for all using (public.eh_herval_admin()) with check (public.eh_herval_admin());

-- Os 4 cenários antigos viram MODELOS, reescritos sem dado inventado e sem as
-- frases que o prompt da Helô proíbe (gratuita, sem custo, cancelamento por
-- iniciativa própria, afirmar o que não está cadastrado).
insert into public.teste_ia_cenarios (clinica_id, nome, descricao, ordem) values
  (null, 'Lead novo pedindo preço', 'Lead do Meta Ads que chega no WhatsApp perguntando quanto custa, antes de qualquer contato.', 1),
  (null, 'Objeção de preço', 'Lead recebeu o orçamento, achou caro e ficou em silêncio. A régua dispara a retomada.', 2),
  (null, 'Confirmação de consulta', 'Lembrete 24h antes da consulta, com o desfecho de quem pede para remarcar.', 3),
  (null, 'Pergunta sobre especialidade pausada', 'Lead pergunta por um serviço que está inativo. A IA não pode oferecer nem agendar.', 4);

insert into public.teste_ia_mensagens (cenario_id, ordem, autor, texto, fonte)
select c.id, v.ordem, v.autor, v.texto, v.fonte
from public.teste_ia_cenarios c
join (values
  ('Lead novo pedindo preço', 1, 'Lead', 'Oi, vi o anúncio de vocês. Quanto custa?', null),
  ('Lead novo pedindo preço', 2, 'Sistema', 'Lead novo do anúncio entra em Leads Recebidos.', 'Funil · Leads Recebidos'),
  ('Lead novo pedindo preço', 3, 'IA', 'Oi! Aqui é a Helô, do {clinica}. O valor depende do seu caso, por isso quem define é o profissional na avaliação. Posso te explicar como ela funciona?', 'Estratégia da Clínica · Valores'),
  ('Lead novo pedindo preço', 4, 'Lead', 'E dá pra parcelar?', null),
  ('Lead novo pedindo preço', 5, 'IA', 'Dá sim: {formas_de_pagamento}, com parcelamento em até {parcelamento}x no cartão de crédito. Quer que eu veja um horário para esta semana?', 'Estratégia da Clínica · Formas de pagamento'),
  ('Lead novo pedindo preço', 6, 'Lead', 'Pode ser quinta de manhã', null),
  ('Lead novo pedindo preço', 7, 'IA', 'Ótimo! Quinta de manhã com {profissional}, em {endereco}. Qual horário da manhã encaixa melhor para você?', 'Profissionais · Estratégia da Clínica · Endereço'),

  ('Objeção de preço', 1, 'Lead', 'Recebi o orçamento, mas achei bem caro pra mim agora', null),
  ('Objeção de preço', 2, 'Sistema', 'A IA reconheceu uma objeção de preço e usa a resposta cadastrada.', 'Quebra de Objeções · Está muito caro'),
  ('Objeção de preço', 3, 'IA', 'Entendo. O que mais pesa para você: o valor total ou a forma de pagar? Posso te mostrar as opções: {formas_de_pagamento}, em até {parcelamento}x no cartão.', 'Quebra de Objeções · Está muito caro'),
  ('Objeção de preço', 4, 'Lead', 'É que vi mais barato numa clínica aqui perto', null),
  ('Objeção de preço', 5, 'IA', 'Vale comparar o que está incluso em cada proposta: quem faz o procedimento, os produtos usados e o acompanhamento. Posso te explicar como funciona aqui para você comparar com calma.', 'Quebra de Objeções · Vi mais barato em outra clínica'),
  ('Objeção de preço', 6, 'Lead', 'Manda aí então', null),
  ('Objeção de preço', 7, 'IA', 'Te explico por aqui mesmo, sem pressa. Se fizer sentido para você, o próximo passo é a avaliação com {profissional}.', 'Quebra de Objeções · Vou pensar e retorno'),

  ('Confirmação de consulta', 1, 'Sistema', 'Disparo automático: lembrete enviado 24h antes do horário marcado.', 'Régua de Automação · Lembrete 24h'),
  ('Confirmação de consulta', 2, 'IA', 'Oi! Passando para lembrar da sua avaliação amanhã com {profissional}, em {endereco}. Posso contar com a sua presença? É só me responder com um sim.', 'Templates · Lembrete 24h'),
  ('Confirmação de consulta', 3, 'Lead', 'Amanhã não vai dar, tenho reunião nesse horário', null),
  ('Confirmação de consulta', 4, 'IA', 'Sem problema. Vou olhar os horários livres da agenda e já te mando duas opções, tudo bem?', null),
  ('Confirmação de consulta', 5, 'Lead', 'Pode ser', null),
  ('Confirmação de consulta', 6, 'Sistema', 'A IA oferece só horários livres da agenda, em dias diferentes.', 'Agenda · Horários livres'),

  ('Pergunta sobre especialidade pausada', 1, 'Lead', 'Vocês fazem drenagem linfática? Queria começar esse mês', null),
  ('Pergunta sobre especialidade pausada', 2, 'Sistema', 'Especialidade marcada como inativa: a IA não oferece nem agenda, apenas aciona a equipe.', 'Especialidades · Inativa'),
  ('Pergunta sobre especialidade pausada', 3, 'IA', 'Esse procedimento está pausado no momento. Vou deixar anotado para a equipe te avisar assim que voltar, tudo bem?', 'Especialidades · Como abordar'),
  ('Pergunta sobre especialidade pausada', 4, 'Lead', 'Tudo bem. E limpeza de pele vocês fazem?', null),
  ('Pergunta sobre especialidade pausada', 5, 'IA', 'Esse eu preciso confirmar com a equipe para não te passar nada errado. Me conta o que você gostaria de melhorar na pele, para eu já deixar encaminhado?', null)
) as v(nome, ordem, autor, texto, fonte) on v.nome = c.nome
where c.clinica_id is null;
