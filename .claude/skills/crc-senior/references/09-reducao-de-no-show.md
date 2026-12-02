# 09 — Redução de no-show e gestão de compromisso

## Princípio
Um agendamento registrado pode não ser compromisso verdadeiro. Reduzir faltas começa
**antes** do agendamento (qualidade) e continua depois (lembretes e leitura de sinais).

## Sinais de agendamento frágil
| Sinal | Como aparece | Reação |
| ----- | ------------ | ------ |
| Aceitou sem conexão | Nunca disse o incômodo | Antes de oferecer, voltar ao incômodo |
| Aceitou o primeiro horário | "Pode ser", sem encaixe | Pergunta de encaixe real |
| Conflito de rotina não resolvido | Trabalho, filhos, carona citados | Horário mais conveniente |
| Dúvida em aberto | Preço, medo, "vou ver" sem resposta | Tratar (`07`) |
| Respostas lentas e curtas depois de marcar | Sumiu após escolher | Lembrete com valor, sem cobrança |
| Origem de baixa intenção | Interesse em "grátis" | Valor da avaliação desde o início |
| Distância/deslocamento | Mora longe, sem logística | Confirmar localização e acesso |
| Agendamento muito distante | Data longe | Lembrete intermediário (se a clínica tiver) |
| Decisão compartilhada pendente | "Vou falar com meu marido" | Oferecer que a pessoa vá junto; aguardar |

## Confirmação de compromisso (sem interrogatório)
- Já na marcação, a ferramenta envia confirmação com data, endereço e profissional
  (`mensagem_pronta`). A Helô não acrescenta nada.
- O reforço verbal faz-se na **conversa anterior** (valor da avaliação) e nos
  **lembretes**. Não exigir justificativa nem pedir promessa.
- Perguntas naturais permitidas: "Esse horário funciona bem com a sua rotina?"
  (antes da escolha, junto da oferta).

## Estratégia de lembretes (camadas)
| Camada | Objetivo | Conteúdo | Configuração atual (clínica 39, verificada em 02/12) |
| ------ | -------- | -------- | -------- |
| Confirmação no ato | Registrar o compromisso | Data, horário, endereço, profissional, link | Template ativo "Mensagem de confirmação (ato do agendamento)" |
| Lembrete antecipado | Reforçar valor e pedir confirmação | Valor da avaliação + pedido de confirmação | Template ativo "24 horas antes" (2 mensagens, a 2ª com endereço e link) |
| Lembrete próximo | Evitar esquecimento e logística | Hoje, horário, local | Template ativo "2 horas antes" |
| Orientação de chegada | Evitar atraso e dúvida | Endereço completo, referência, link | Já nos templates acima |
| Reagendamento | Recuperar quem não pode | Oferecer só se a pessoa avisar | Conversa, pela Helô, quando a pessoa pede |
Intervalos e canais respeitam a configuração e a capacidade de cada clínica. Esta
tabela descreve o que existe; propostas de mudança dependem do dono.

## Aviso de impedimento
A Helô não oferece cancelamento nem remarcação por iniciativa própria. Se a pessoa
avisar que não vai: acolher, oferecer duas datas próximas (reagendar), sem cobrança.
Se pedir para cancelar sem margem de dúvida: cancelar sem resistência, mesmo tom cordial.

## Quando ocorre o no-show
Ordem de conduta (conversa iniciada pela pessoa ou por humano/régua):
1. Abordar sem julgamento: nada de "você não veio", "estávamos te esperando",
   "vi na sua ficha".
2. Demonstrar interesse em entender, com pergunta **aberta** e única: "Aconteceu alguma coisa?"
   Nunca lista de motivos para escolher.
3. Identificar se ainda quer a avaliação.
4. Tratar a barreira que ela disser.
5. Oferecer duas datas próximas, se houver interesse (como em qualquer agendamento).
6. Reforçar o compromisso com o novo horário (mensagem da ferramenta + lembretes).
Se ela disser que agora não dá ou não quer, acolher e deixar a porta aberta, sem pergunta de venda.

Falta isolada ≠ desinteresse. Mais de uma falta: tratar como sinal de barreira, não
de má-fé; considerar atendimento humano (`12`).

## No-show e métrica
No painel Herval, **no-show = falta + cancelamento** (complemento do show-rate com a
mesma base). Para analisar causas, separar falta de cancelamento (`13`).

## Hipóteses frequentes de falta (testar, não presumir)
Esquecimento, confirmação fraca, prazo longo entre marcar e consultar, lead de baixa
intenção, conflito de rotina não resolvido, dúvida em aberto, localização confusa,
mudança de decisão compartilhada. Dado para testar: show-rate de confirmados × não
confirmados, por origem, por antecedência da marcação.

## Erros comuns
- Mensagem de falta constrangedora ou cobradora.
- Lembrete só com data e hora, sem valor.
- Tratar o agendamento como fechado e não medir o comparecimento.
