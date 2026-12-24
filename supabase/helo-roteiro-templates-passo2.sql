-- Passo 2 da proposta "Helô usando o roteiro de templates do CRC" (24/12/2026).
-- Migration aplicada: helo_roteiro_templates_passo2.
-- Adiciona 2 colunas (nada lê ainda) e grava: resumos dos áudios/imagens das clínicas 39 e 40,
-- "quando usar" de cada template e o favorecido do Pix. Os templates do CRC NÃO mudam.
-- Para desfazer: atualizar as duas colunas novas para nulo e pix_favorecido para nulo.

alter table public.template_mensagens add column if not exists resumo_para_ia text;
alter table public.templates add column if not exists quando_usar text;

comment on column public.template_mensagens.resumo_para_ia is 'O que o áudio/imagem diz, para a Helô saber o que o lead recebeu (a Helô não ouve nem vê a mídia).';
comment on column public.templates.quando_usar is 'Quando a Helô deve escolher este template no atendimento.';

update public.clinicas set pix_favorecido = 'Clínica Aurea Solucoes Esteticas Ltda' where id = 39;
update public.clinicas set pix_favorecido = 'GUSTAVO AMARAL ESTETICA AVANCADA LTDA' where id = 40;

-- Resumos (por id da mensagem do template)
update public.template_mensagens tm set resumo_para_ia = v.r
from (values
  (90, 'Áudio: diz que vai explicar valores e o procedimento, mas antes pede para a pessoa contar o que mais incomoda hoje na região dos olhos.'),
  (91, 'Áudio: o Dr. Geronimo é médico há mais de 8 anos, especialista em microcirurgias faciais, com a blefaroplastia como carro-chefe. A blefaroplastia avançada remove o excesso de pele das pálpebras superiores e as bolsas de gordura de baixo, rejuvenesce o olhar, tira o aspecto de cansaço e melhora o campo de visão quando a pele atrapalha. O corte é feito na dobra natural da pele e a cicatriz fica praticamente invisível.'),
  (93, 'Áudio: o procedimento é totalmente personalizado, então o valor exato só é dado na consulta de avaliação com o Dr. Geronimo. Para dar uma base, a blefaroplastia fica em média de R$ 3.000 a R$ 5.000 o protocolo completo, podendo ser um pouco menos ou um pouco mais.'),
  (94, 'Áudio: convida a pessoa a ver com os próprios olhos os resultados de pacientes que fizeram o procedimento (as imagens enviadas em seguida).'),
  (95, 'Imagem de resultado de paciente do Dr. Geronimo, enviada junto do áudio Valor + Resultado.'),
  (96, 'Imagem de resultado de paciente do Dr. Geronimo, enviada junto do áudio Valor + Resultado.'),
  (97, 'Imagem de resultado de paciente do Dr. Geronimo, enviada junto do áudio Valor + Resultado.'),
  (98, 'Imagem de resultado de paciente do Dr. Geronimo, enviada junto do áudio Valor + Resultado.'),
  (100, 'Áudio: o próximo passo é a consulta de avaliação. A clínica fica no Edifício Mediterrâneo, bairro Jardim do Mar, em São Bernardo do Campo. Pergunta se a pessoa mora na região ou no entorno.'),
  (101, 'Áudio: a avaliação com o Dr. Geronimo custa R$ 130. Para reservar a vaga a clínica pede 50% antecipado (R$ 65) e os outros R$ 65 são pagos no dia, na clínica. Pergunta se a pessoa tem mais disponibilidade de manhã ou à tarde.'),
  (103, 'Áudio: diz que vai fazer o pré-cadastro na agenda do Dr. Geronimo enquanto a pessoa paga os 50% da consulta (1 a 2 minutos). Avisa que a chave Pix vem logo abaixo e pede que a pessoa envie o comprovante para deixar a vaga reservada e confirmada.'),
  (115, 'Áudio: existem riscos, como em qualquer procedimento; o risco no pós está em não seguir as orientações do Dr. Geronimo (cuidar da região dos pontos, higiene, tomar as medicações). Diabéticos, hipertensos e pessoas com doença crônica são avaliados pelo doutor: estando estabilizados e acompanhados, não há problema.'),
  (116, 'Áudio: o doutor trabalha só com anestesia local; a pessoa não fica sedada nem inconsciente. A equipe e a clínica têm estrutura adequada, com regulamentação e aprovação da Anvisa e dos órgãos de saúde e vigilância sanitária.'),
  (117, 'Áudio: aceita dinheiro, Pix e débito à vista, com desconto de até 5% somente para pagamento à vista; crédito em até 10x sem juros; também entrada mais parcelamento facilitado. Não trabalha com boleto nem plano de saúde.'),
  (57, 'Áudio: promete explicar tudo (valores e consulta), mas antes pede para entender o caso: o que despertou o interesse em harmonização íntima.'),
  (58, 'Áudio: o Dr. Gustavo usa uma técnica avançada que une ácido hialurônico e bioestimulador: resultado superior, usa menos produto (melhor custo-benefício) e dura de 1 a 1,5 ano (o convencional dura de 8 meses a 1 ano). A aplicação é nos contornos do pênis, deixando preenchido, harmônico e natural.'),
  (60, 'Áudio: o procedimento é 100% personalizado, então não passa valor fechado; como base, em média fica em torno de R$ 4.000 a R$ 5.000. Convida a ver 2 resultados de pacientes do Dr. Gustavo (as imagens em seguida).'),
  (61, 'Imagem de resultado de paciente do Dr. Gustavo, enviada junto do áudio Valor + Resultado.'),
  (62, 'Imagem de resultado de paciente do Dr. Gustavo, enviada junto do áudio Valor + Resultado.'),
  (64, 'Áudio: reforça que a avaliação com o Dr. Gustavo é indispensável para explicar o que faz sentido no caso e tirar dúvidas. Os atendimentos presenciais são na Rua Desembargador Martins Pereira, bairro Graças, Recife. Pergunta se a pessoa mora na região ou no entorno.'),
  (66, 'Áudio: a avaliação com o Dr. Gustavo custa R$ 100. Para reservar a vaga pede 50% antecipado (R$ 50) e os outros R$ 50 são pagos no dia, na clínica. Pergunta se prefere manhã, tarde ou noite.'),
  (68, 'Áudio: diz que vai fazer o pré-cadastro e a pré-reserva na agenda do Dr. Gustavo enquanto a pessoa paga a consulta (1 a 2 minutos); a chave Pix vem logo abaixo e pede o comprovante para deixar a vaga reservada e confirmada no dia e horário combinados.'),
  (71, 'Áudio: o resultado não acaba de uma vez ao fim do prazo. O Dr. Gustavo acompanha com consultas periódicas de retorno e pode fazer pequenos retoques de manutenção, para durar bem mais que 1 a 1,5 ano.'),
  (118, 'Áudio: existem riscos, como em qualquer procedimento; o risco no pós está em não seguir as orientações do Dr. Gustavo (10 dias sem relações sexuais e tomar as medicações). Diabéticos, hipertensos e pessoas com doença crônica são avaliados: estando estabilizados e acompanhados, não há problema.'),
  (119, 'Áudio: aceita dinheiro, Pix e débito à vista, com desconto de até 5% somente para pagamento à vista; crédito em até 10x sem juros; também entrada mais parcelamento facilitado. Não trabalha com boleto nem plano de saúde.'),
  (120, 'Áudio: o procedimento pode ser feito no mesmo dia da avaliação e dura cerca de 1 a 1,5 hora. Não é obrigatório fazer no mesmo dia; depende mais da pessoa.')
) as v(id, r)
where tm.id = v.id;

-- Quando usar (por id do template)
update public.templates t set quando_usar = v.q
from (values
  (7, 'Primeira resposta a um lead novo: apresentar-se e perguntar o que mais incomoda.'),
  (44, 'Depois que o lead contou o que incomoda: explicar a técnica do doutor.'),
  (45, 'Depois que o lead reagiu à técnica: dar a média de valor e mostrar resultados.'),
  (46, 'Depois dos resultados: reforçar a avaliação e perguntar se mora na região.'),
  (47, 'Depois de saber se mora na região: informar o valor da avaliação e o sinal de 50% e perguntar o período.'),
  (48, 'Depois que o lead escolheu um horário que existe na agenda: pré-reserva, chave Pix e pedido do comprovante.'),
  (58, 'Só se o lead perguntar sobre riscos ou segurança.'),
  (59, 'Só se o lead perguntar sobre anestesia, dor ou onde é feito.'),
  (60, 'Só se o lead perguntar como pagar, parcelar ou sobre desconto.'),
  (52, 'Se o lead pedir o endereço.'),
  (53, 'Se o lead perguntar sobre a formação do doutor.'),
  (55, 'Quando o lead só cumprimentar sem dizer o que quer.'),
  (56, 'Primeira resposta a um lead novo que se identificou pelo nome.'),
  (57, 'Primeira resposta a um lead novo sem nome.'),
  (19, 'Primeira resposta a um lead novo: apresentar-se e perguntar o que despertou o interesse.'),
  (30, 'Depois que o lead contou o que despertou o interesse: explicar a técnica do doutor.'),
  (31, 'Depois que o lead reagiu à técnica: dar a média de valor e mostrar resultados.'),
  (32, 'Depois dos resultados: reforçar a avaliação e perguntar se mora na região. Quem não mora na região é oferecido consulta on-line.'),
  (33, 'Depois de saber se mora na região: informar o valor da avaliação e o sinal de 50% e perguntar o período.'),
  (34, 'Depois que o lead escolheu um horário que existe na agenda: pré-reserva, chave Pix e pedido do comprovante.'),
  (35, 'Só se o lead perguntar quanto tempo dura o resultado.'),
  (61, 'Só se o lead perguntar sobre riscos ou segurança.'),
  (62, 'Só se o lead perguntar como pagar, parcelar ou sobre desconto.'),
  (63, 'Só se o lead perguntar se o procedimento pode ser feito no mesmo dia.'),
  (38, 'Se o lead pedir o endereço.'),
  (36, 'Se o lead perguntar sobre a formação do doutor.'),
  (43, 'Quando o lead só cumprimentar sem dizer o que quer.'),
  (42, 'Primeira resposta a um lead novo sem nome.'),
  (54, 'Primeira resposta a um lead novo que se identificou pelo nome.'),
  (37, 'NÃO escolher: a confirmação é enviada pela ferramenta de agenda.')
) as v(id, q)
where t.id = v.id;
