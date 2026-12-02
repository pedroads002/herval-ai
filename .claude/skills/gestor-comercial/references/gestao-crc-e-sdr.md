# Gestão de CRC e SDR

> Esta referência é de **gestão do processo**. Para escrever a resposta a um lead
> específico, usar a skill `crc-sdr-herval`. Não duplicar scripts e playbooks de
> objeção dela; aqui ficam processo, cadência, produtividade e controle.

## 1. Finalidade da CRC
Em clínica de estética, a CRC existe para **converter oportunidades em avaliações
agendadas e, principalmente, em avaliações com comparecimento**. Agendar sem
comparecer gera ilusão de resultado e agenda vazia. O indicador-chave da CRC é o
**comparecimento** (e o show-rate), com o agendamento como meio.

SDR (pré-venda) qualifica e passa; CRC agenda, confirma e recupera. Em clínicas
pequenas a mesma pessoa faz os dois papéis, o que é aceitável se as etapas e métricas
forem separadas. Com a Helô no WhatsApp, a divisão típica é: Helô faz primeiro
atendimento, qualificação e follow-up automático; humano assume ligação, exceções,
objeções complexas e confirmação sensível. Não alterar essa divisão sem decisão do
dono do projeto.

## 2. Processo mínimo de um CRC (ponta a ponta)

| Etapa | Objetivo | Regra operacional | Evidência / indicador |
| ----- | -------- | ----------------- | --------------------- |
| 1. Recepção do lead | Responder rápido | Meta de tempo de primeira resposta definida pela clínica (ex.: poucos minutos em horário comercial); fora do horário, resposta inicial + retorno no início do expediente | Tempo de 1ª resposta (mediana e % dentro da meta) |
| 2. Primeiro contato | Abrir conversa e entender | Mensagem pessoal + pergunta aberta sobre o objetivo; ligação quando houver telefone e perfil | Taxa de lead contatado |
| 3. Qualificação | Saber se vale agendar | Critérios escritos (procedimento de interesse, cidade/deslocamento, momento, decisor, faixa de investimento sem forçar) | % qualificados; motivos de desqualificação |
| 4. Agendamento | Marcar avaliação | Ofertar 2 horários concretos; confirmar dados; explicar o que é a avaliação | Taxa de agendamento (base declarada) |
| 5. Confirmação | Garantir presença | Sequência na seção 4 | % confirmados; show-rate por confirmado x não confirmado |
| 6. Dia da consulta | Evitar falta | Reconfirmação no dia, orientações de chegada | Comparecimento |
| 7. Pós-consulta | Registrar desfecho | Baixa no mesmo dia (compareceu, faltou, cancelou) | % de consultas com baixa em 24h |
| 8. Recuperação | Reativar no-show e perdidos | Reagendar rápido (seção 5), régua de follow-up | Taxa de recuperação |

## 3. Tentativas de contato
Cadência é decisão da clínica; o gestor propõe e testa. Referência de trabalho (não
é dado de mercado): primeiros 2 dias com contato mais frequente, depois espaçado,
alternando canal (WhatsApp, ligação) e conteúdo (valor, prova, convite), com fim
definido. Todo lead em cadência deve ter **próxima ação com data**. Lead sem próxima
ação é lead parado. **Na operação Herval, a régua F1–F7 e as regras de envio da Helô
já existem e não devem ser alteradas por esta skill**; sugestões de mudança vão como
recomendação ao dono do projeto.

## 4. Redução de no-show (hipóteses e alavancas)
No-show é sintoma. Primeiro medir: show-rate por origem, por intervalo
marcação→consulta, por dia da semana/horário, por CRC, por confirmado vs. não
confirmado. Depois escolher alavancas:

1. **Reduzir o intervalo entre marcar e consultar** quando possível (a probabilidade de falta tende a crescer com o prazo — testar com os dados da clínica).
2. **Confirmação em camadas:** na marcação (resumo + pedido de "ok"), D-1 e no dia; lembrete com endereço, estacionamento, nome do profissional e duração.
3. **Compromisso ativo:** pedir que o lead confirme por escrito, não só "visualizou".
4. **Contexto de valor:** lembrar o que será avaliado e o que a pessoa disse querer (usar as palavras dela).
5. **Facilitar remarcação:** oferecer remarcar em vez de faltar; lead que avisa antes é recuperável.
6. **Qualidade na marcação:** não empurrar agendamento de lead sem intenção para "bater meta"; medir CRC por comparecimento, não só por agenda.
7. **Plano para quem não confirma:** ligação humana antes de liberar o horário (política da clínica).

Não prometer brinde, desconto ou escassez falsa para forçar comparecimento. Urgência
só quando real (agenda do profissional, condição com data real).

## 5. Reagendamento e recuperação
- Contato com no-show em até 24 h (curto prazo = maior chance), tom acolhedor, sem cobrança.
- Oferecer 2 novos horários; registrar motivo da falta (categorias fixas).
- Segunda falta: política da clínica (confirmação por ligação, pedido de compromisso).
- Reagendamento conta **uma oportunidade**, não duas: não inflar agendamentos.
- Recuperação de perdidos: segmentar por motivo (preço, timing, sumiu, concorrente) e por tempo; mensagem de reativação com novidade/valor real; limite de tentativas.

## 6. Produtividade — como medir sem enganar
Volume de atividade (mensagens, ligações) é **esforço**, não resultado. Medir em
camadas por CRC, no mesmo período e **ajustado pela carteira que recebeu**:

1. Esforço: leads trabalhados, tentativas, % com próxima ação.
2. Eficiência de processo: tempo de resposta, follow-ups no prazo, % com baixa.
3. Resultado: agendamento, comparecimento, show-rate, recuperação.
4. Qualidade: auditoria de amostra de conversas e ligações (roteiro de avaliação em `gestao-de-pessoas.md`).

Distribuição de leads desigual (origem, horário, fila) distorce qualquer ranking; checar
antes de comparar pessoas.

## 7. Identificar falhas operacionais — checklist de auditoria rápida
- Leads sem 1ª resposta há mais que a meta (quantos, quais origens, que horário).
- Leads parados na mesma etapa acima do prazo.
- Agendamentos sem confirmação a < 24 h da consulta.
- Consultas passadas sem baixa.
- Leads sem responsável ou sem próxima ação.
- Motivos de perda "outros" acima de uma fração relevante.
- Automação de lembrete/follow-up sem log de execução recente.
- Divergência entre agenda, CRM e financeiro.

## 8. Meta de CRC — como definir sem arbitrariedade
Ancorar na linha de base de 3 meses da própria clínica e na capacidade da agenda:
meta de comparecimentos = capacidade de avaliações × ocupação desejada; deduzir
agendamentos necessários dividindo pelo show-rate histórico; deduzir leads
necessários dividindo pela taxa de agendamento histórica. Mostrar a conta. Meta
exige que a clínica tenha capacidade para atender o resultado.

## 9. Exemplo de decisão
Cenário: CRC A agenda muito e tem show-rate baixo; CRC B agenda menos e tem show-rate alto. Não declarar B "melhor" de imediato: comparar comparecimentos por lead recebido e a origem dos leads de cada um; verificar se A agenda lead de baixa intenção (pressão para meta) ou recebe origem diferente; auditar confirmações. Decisão provável: ajustar a meta de A para comparecimento e treinar confirmação, e não tratar volume de agenda como sucesso.
