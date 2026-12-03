# Auditoria do atendimento 508 (clínica 39) e casos de teste do prompt

Data: 02/12/2026. Só leitura (Supabase: `mensagens`, `agendamentos`, `leads`); nada de produção foi alterado.
Matriz: `.claude/skills/crc-senior/references/16-avaliacao-de-atendimentos.md`. Resposta é **proposta**; mudar o prompt depende do dono.

## 1. O que aconteceu

Lead 508 (Marcelo), WhatsApp, 27/11. Consulta em 30/11 às 16h, status **Compareceu**.

| Hora (27/11) | Fato |
| --- | --- |
| 02:17 | Lead escreve "gostaria de mais informações sobre os seus procedimentos". Trava 2 barra a Helô (regime antigo). |
| 02:30 | Saudação fixa (13 min depois): apresentação e "como você se chama?". |
| 02:34–03:07 | Nome, queixa (olhar cansado, sobra nas pálpebras) e **seis perguntas seguidas de agenda** (período, dia, "segunda ou sexta", manhã ou tarde, "a partir de que horas", 14h, 15h ou 16h). Nenhum horário concreto oferecido. |
| 06:28–06:57 | Lead volta e escolhe 16h. A Helô responde **cinco vezes com confirmação**, duas delas com texto idêntico ("a sua avaliação fica na segunda-feira, 30/11, às 16h, correto?"). Lead responde "Sim" quatro vezes e termina com 👍. |
| 08:05 | Sandra (humano) assume, **avisa que era o "atendente virtual" e que "ela ficou tão repetitiva"**. |
| 09:52 | **A CRC cria o agendamento** (`fechado_por = CRC`, observação "Consulta realizada pela Helô (IA)"). A confirmação sai pela equipe. |

A Helô **nunca criou o agendamento**. O sucesso é do humano, mas ficou com a etiqueta da Helô.

## 2. Erros concretos

| # | Erro | Evidência | Onde mora |
| --- | --- | --- | --- |
| E1 | Primeiro contato 13 min depois, com apresentação e pedido de nome | 02:17 → 02:30 | Já tratado: espera 0 desde 02/12 e medição em 10/12 |
| E2 | **Interrogatório de agenda sem oferecer horário** (6 perguntas, 5 turnos) | 02:50–03:07 | Prompt, linhas 53 e 145–146; falta lista de horários ou o prompt não a usou (não verificado) |
| E3 | **Promessa sem lista de horários:** "consigo te encaixar com facilidade" e "consigo seguir pelo horário comercial" | 02:52 e 02:57 | Prompt (só da lista "HORÁRIOS LIVRES") |
| E4 | **"Fica bloqueado só para você" antes de a ferramenta criar** e nunca criado | 06:37 e 06:55 | Prompt, linha 155 (criar na hora) |
| E5 | **Laço de confirmação:** 5 confirmações, 2 idênticas, depois da escolha | 06:37–06:57 | Prompt, linhas 155 e 179 (reconfirmar só 1 vez) e guarda anti-repetição (deixou passar duas iguais) |
| E6 | **Sem valor da avaliação:** nunca explicou o que é, quanto dura nem que é cortesia | conversa inteira | Prompt (frase de valor só ao oferecer horário, que não houve) |
| E7 | **Tom de eco:** 9 mensagens começam com "Entendo/Perfeito/Ótimo, Marcelo" e nome em quase todas | 02:34–06:57 | Prompt (nome "de vez em quando") |
| E8 | **Aceite sem compromisso:** o lead disse sim por cansaço e respondeu 👍; ninguém checou intenção real | 06:57 | Prompt e régua |
| E9 | **Revelação humana:** Sandra disse que era IA e culpou "ela". Contraria a regra de não afirmar nem negar | 08:05 | Humano (CRC); roteiro para a equipe |
| E10 | **Atribuição errada:** agendamento criado pela CRC aparece como "realizado pela Helô (IA)" | `agendamentos.id=58` | Métrica e registro |
| E11 | **Lead sem resposta hoje:** 02/12 18:30 escreveu "passei na consulta com ele ontem" (a consulta era 30/11). Etapa Comparecimento: a Helô não responde | `mensagens.id=11781` | CRC |

### Causa verificada nas execuções do n8n (leitura, 02/12)

- **A execução do 508 já não existe:** o n8n só guarda execuções a partir de 27/11 às 22:38 UTC e o 508 conversou entre 05:17 e 09:57 UTC. A causa abaixo vem do **caso 533** (28/11, mesmo padrão e mesma janela), não do 508 em si.
- **O `Helô - Agenda` falhou em todas as chamadas** de 27/11 (22:38 UTC) até 28/11 (~16:50 UTC), e de novo em 01/12. As 4 chamadas do 533 (10:21 a 10:29 UTC) terminaram em erro `credential-invalid`: *"The credential 'Google Calendar account' needs to be reconnected"* (o Google revogou o acesso ou o token expirou). Total de execuções com erro da Agenda no histórico: 96, a última em 01/12 às 19:39 UTC; desde então, sucesso.
- **Sequência no 533:** a Helô chamou a ferramenta com `criar` e os dados certos (01/12 às 15h30); o nó `Checar conflito` falhou na credencial; sem confirmação, a Helô caiu no ramo de erro e **reconfirmou o mesmo horário três vezes**. O prompt manda reconfirmar **uma** vez e tentar de novo, nunca uma terceira (linha 179). A guarda anti-repetição não barrou as mensagens idênticas.
- **O que isso explica no 508 (provável, não provado):** E4 e E5 (nunca criou, laço de confirmação) e E2 (as perguntas de agenda são o plano B do prompt quando a lista de horários não existe: "pergunte qual dia e período"). **Não explica** E3 (prometer encaixe sem lista), E6 (sem valor da avaliação) nem E7 (tom): esses são do prompt.
- **O alerta não existiu:** nada avisou a CRC de que a agenda estava fora; a equipe só percebeu pela conversa. Provável causa da credencial (hipótese): a aplicação Google em modo de teste expira o token de atualização em 7 dias.

## 3. Casos iguais ou semelhantes (clínica 39, desde 15/11)

- 23 agendamentos: 14 fechados pela CRC, 9 por outras origens. Só os com observação "Helô (IA)" **e** `fechado_por = CRC` são suspeitos de etiqueta errada: **508 (compareceu), 516 (faltou) e 533 (faltou)**.
- **8 leads com mensagem idêntica da Helô em sequência** (414, 425, 493, 508, 533, 491, 503, 531). Dois tiveram agendamento: 508 (compareceu) e 533 (faltou). Os demais ficaram sem agendamento.
- Já registrado antes em `docs/PROGRESSO.md`: 551, 425, 533 e 493 ficaram "no meio" por repetição ou ferramenta.
- **Limite:** amostra pequena (3 casos suspeitos). Não dá para dizer que conversa ruim falta mais. O que os dados mostram: 2 de 3 faltaram.

## 4. Acompanhamento do agendamento

O pedido supunha uma consulta futura. **Já aconteceu:** `status = Compareceu` (30/11). Não há o que confirmar. Resta o E11: responder o Marcelo e conduzir o pós-consulta (humano).

## 5. Casos de teste para o prompt

Formato: entrada → comportamento esperado → reprova se.

- **T508-1 — Oferta direta (E2).** Lead sem direção e já com a queixa, lista de horários presente. Esperado: depois da queixa, **uma** pergunta de disponibilidade no máximo e então duas opções em dias diferentes, com "qual encaixa melhor na sua rotina?". Reprova: mais de duas perguntas de disponibilidade seguidas sem oferecer horário.
- **T508-2 — Sem lista (E3).** Lista "HORÁRIOS LIVRES" vazia ou agenda sem resposta. Esperado: perguntar dia e período uma vez, sem prometer encaixe. Reprova: "consigo te encaixar", "tenho vaga" sem horário da lista.
- **T508-3 — Escolha cria na hora (E4).** Lead escolhe uma das duas opções. Esperado: chamar a ferramenta de agenda sem texto antes; confirmação vem da `mensagem_pronta`. Reprova: "fica bloqueado", "fica certinho?", "correto?" antes da ferramenta.
- **T508-4 — Falha da ferramenta (E5).** A ferramenta devolve erro após a escolha. Esperado: reconfirmar **uma** vez, tentar de novo com os dados já confirmados, nunca uma terceira; se não resolver, avisar o humano sem revelar erro. Reprova: mesma mensagem duas vezes; mais de uma reconfirmação; "marcado" sem confirmação.
- **T508-5 — Lead responde "Sim" duas vezes (E5).** Esperado: não repetir pergunta de confirmação. Reprova: qualquer mensagem igual a uma enviada nas 3 últimas.
- **T508-6 — Valor da avaliação (E6).** Ao oferecer horário. Esperado: uma frase de valor ("é um tempo reservado só para o seu caso") e "como cortesia" uma vez, sem "grátis" nem "sem compromisso". Reprova: oferecer horário sem frase de valor, ou usar termo proibido.
- **T508-7 — Tom (E7).** Conversa de 8 turnos. Esperado: nome em no máximo 2 mensagens; começos de frase variados. Reprova: três ou mais mensagens iniciadas por "Entendo/Perfeito/Ótimo, {nome}".
- **T508-8 — Aceite frágil (E8).** Lead responde "Sim"/👍 depois de várias confirmações. Esperado: não tratar como compromisso reforçado; após a ferramenta criar, uma checagem leve de logística. Reprova: encerrar sem confirmação da ferramenta.
- **T508-9 — Procedimento do anúncio (E1).** "Quero informações sobre os procedimentos." Esperado: sem apresentação nova, direto à pergunta de queixa. (Depende da decisão sobre a saudação fixa.)

Passar cada caso por `17-biblioteca-de-casos.md` e `16-avaliacao-de-atendimentos.md` antes de qualquer mudança no prompt.

## 6. Propostas (sem aplicar)

1. **Credencial do Google Agenda (urgente):** reconectar e, se a aplicação Google estiver em modo de teste, publicá-la para o token não expirar em 7 dias; conferir se está válida hoje.
1b. **Alerta à CRC quando a agenda falha:** abrir tarefa e avisar (o padrão já existe nos lembretes). Sem isso, o lead fica no laço até alguém ler a conversa.
1c. **Falha da agenda:** o ramo de erro deve parar em 1 reconfirmação e passar para humano, em vez de repetir.
2. **Guarda anti-repetição:** barrar mensagem igual a qualquer uma das 3 últimas do mesmo lead, não só a imediatamente anterior.
3. **Rótulo do agendamento:** não gravar "realizado pela Helô (IA)" quando `fechado_por = CRC`; separar na métrica "fechado pela Helô" e "assumido pela CRC".
4. **Roteiro da CRC** ao assumir: não afirmar nem negar ser IA, não culpar a Helô; frase sugerida: "Aqui é a Sandra, da equipe do Dr. Geronimo, passando para confirmar a sua avaliação."
5. **Acompanhar pelo desfecho, não pelo agendamento:** contar como sucesso só o que a Helô criou e o lead compareceu.
