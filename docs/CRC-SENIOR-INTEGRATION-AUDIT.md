# CRC-SENIOR — Auditoria de integração com a Helô

**Data:** 02/12/2026 · **Natureza:** análise documental. **Nada foi alterado** no n8n, nos prompts, no banco, nos agentes, nas credenciais, na memória nem nas regras comerciais.

## Fontes e limites da análise
Lido: `docs/especificacao-cerebro-ia.md`, `docs/PROGRESSO.md`, `n8n/helo-estado/README.md` e `prompt-supervisor.txt` (cópia versionada do prompt do `Supervisor1`), consulta **somente leitura** aos textos de `templates`/`template_mensagens` e `follow_up_mensagens` da clínica 39.
**Não lido:** o workflow ao vivo no n8n, os nós de guarda em JS linha a linha, nem conversas reais. O prompt versionado pode divergir do publicado; o PROGRESSO diz que o n8n é a fonte da verdade. As conclusões abaixo são **hipóteses de análise**, a validar com conversas reais (ver seção 8).

## 1. Como a arquitetura atual funciona
| Camada | Onde está | O que decide |
| ------ | --------- | ------------ |
| Canal | Webhook/Evolution (WhatsApp) → `Helô - base` | Receber e enviar |
| Travas (código) | `Contexto e Travas`, `Rota Atendimento1` (`trava6_ok`) | Modo da clínica, etapas sem envio, especialidade pausada, espera |
| Contexto | Consultas ao Supabase: lead, clínica, especialidades, objeções, histórico, ficha (`helo_estado`), memória (`helo_memoria`), agenda (horários livres, em toda mensagem) | O que a IA enxerga |
| Inteligência comercial | **Prompt do `Supervisor1`** (persona, ordem da conversa, regras, objeções, exemplos) + ficha + memória (≤10 itens) | O que responder |
| Execução da agenda | Ferramenta/sub-workflow `Helô - Agenda`; `Agendar direto` quando a escolha bate com horário já oferecido | Criar/reagendar/cancelar; `mensagem_pronta` |
| Salvaguardas em código | `Guarda de horários e ficha` (≤2 opções em dias diferentes, anti-repetição), `Conferir endereço` | Corrigir/barrar o que a IA escreveu |
| Régua e lembretes | `follow_up_mensagens` (F1–F7: áudio + texto) e `templates` (confirmação no ato, lembrete 24 h e 2 h) | Mensagens automáticas |
| Painel | Next.js | Fila, etapas, relatórios, pausa manual |

**Onde a inteligência comercial é definida:** no prompt do `Supervisor1` (as seções "Seu nível", "Como conduzir a conversa comercial", "Como você escreve", "Antes de oferecer horário", "Contorno de objeções"), na memória aprovada (poucas linhas), nos textos de templates/régua e nas objeções cadastradas por clínica. **Execução em produção:** n8n (`Helô - base`, `Helô - Agenda`, workflows de follow-up, envio manual, mídia, custo) + Supabase.

Como a IA decide o estágio: **não existe um classificador de estágio**. Ela deduz do histórico, da etapa do funil (`Etapa no funil`), do "Interesse registrado" e da ficha. A decisão "quando oferecer a avaliação" é uma regra textual do prompt (três condições).

## 2. Competências comerciais já presentes (evidência: prompt e docs)
- **Condução com ordem** (motivo → confiança → valor → avaliação → agendamento) e **pergunta aberta** sobre o incômodo, sem cardápio de dores.
- **Conexão e compromisso antes do horário** (três condições; exceção: pedido explícito de marcar).
- **Acolhimento antes da informação**, exceção de acolhimento sem pergunta, tom de pessoa, primeiro nome.
- **Valor da avaliação** ("tempo reservado só para o caso dela"); **cortesia** controlada por código (palavras proibidas trocadas em `Conferir endereço`).
- **Honestidade sobre preço**: só a faixa cadastrada, como média, só se perguntarem, respeitando a política.
- **Duas opções em dias diferentes**, pergunta de encaixe junto, lista de horários do sistema, escolha → criar na hora.
- **Objeções**: contornar uma vez, nunca insistir, falta de condições financeiras (sem venda), "vou ver e te retorno" (sem pressão), objeções cadastradas por clínica.
- **Anti-repetição** em código; ficha de estado por lead (o que foi oferecido/escolhido/agendado).
- **Lead que faltou** (retomada acolhedora na primeira resposta), **já paciente** (não reconstruir confiança do zero), dúvida clínica pós-procedimento encaminhada.
- **Limites clínicos** (regras 4, 6 e 8), **identidade** (nem afirma nem nega ser IA), **isolamento por clínica** (Fase 2 publicada).
- **Lembretes em camadas**: confirmação no ato, 24 h (com pedido de confirmação e endereço), 2 h.

## 3. Competências ausentes ou insuficientes
Classificadas por **evidência**: (D) documentado nos arquivos lidos · (H) hipótese que exige conversa real.
| # | Competência | Situação | Evid. |
| - | ----------- | -------- | ----- |
| 3.1 | Nível de intenção (6 níveis do módulo 03) | Não existe classificação; o prompt trata "sinal de querer resolver" como uma condição binária | D |
| 3.2 | Hipóteses para o sinal "perguntou preço e sumiu" | O prompt cobre objeção quando ela fala; não orienta leitura de silêncio nem retomada específica por estágio (a régua F1–F7 é genérica por tempo) | D |
| 3.3 | Retomada contextualizada por estágio | F1–F7 são mensagens por etapa de tempo, sem distinguir "perguntou preço" × "escolheu horário e sumiu" × "abandonou o agendamento" | D |
| 3.4 | Sinais de agendamento frágil | Não há leitura de fragilidade; só o compromisso pré-oferta | D |
| 3.5 | Valor percebido da avaliação em quem tem cortesia | Presente, mas curto; o diferencial da avaliação não é reforçado no lembrete 2 h (só data/endereço) | D/H |
| 3.6 | Matriz de auditoria e biblioteca de casos | Não existe suíte de testes de conversa (só 4 cenários antigos em `testeIa.ts`; o PROGRESSO diz que os testes do workflow "nunca rodaram") | D |
| 3.7 | Segunda reconstrução de conexão quando a conversa recomeça após dias | Tratado só para quem já é paciente ou faltou | H |
| 3.8 | Prova social ao longo da conversa | Uma vez por conversa (regra); sem gatilho por tipo de dúvida além de "dúvida se funciona/comparando" | D |
| 3.9 | Medição de qualidade do agendamento | Relatórios medem comparecimento e show-rate; **não há** show-rate de confirmados × não confirmados nem por incômodo registrado | D |

## 4. Comportamentos que podem estar baixando a qualidade do agendamento
(Hipóteses a testar com dados; **não** prova de falha.)
1. **Escolha → criar na hora, sem verificação de compromisso.** A regra é correta para evitar repetição (caso 551 Maria, 3 confirmações), mas faz o único ponto de reforço de compromisso ser a pergunta de encaixe da oferta. Se a conexão foi curta, o agendamento nasce frágil.
2. **Exceção "pediu para marcar"**: quem pede horário sem ter dito o incômodo é agendado sem conexão (por desenho). Medir o show-rate desse grupo.
3. **Oferta no mesmo tom para todos os níveis de intenção**: quem está no nível 1–2 recebe duas datas porque "deu sinal" (pergunta de como funciona).
4. **Agenda concorrida dita uma vez**: ok, mas o sinal "horário bloqueado só para você" pode criar a expectativa de compromisso sem o lead ter dito nada de si.
5. **A mensagem de confirmação (ferramenta) é um texto fixo**: confirma dados, mas, pelo trecho consultado, não reforça o valor da avaliação (o lembrete de 24 h é que traz o valor).
6. **"Agendar direto"** quando a pessoa escolhe horário já oferecido: eficiente; sem rastro de qualidade do agendamento.

## 5. Comportamentos que podem contribuir para o no-show
1. Distância entre a confirmação no ato e o lembrete de 24 h: se a marcação é longa, **não há lembrete intermediário** (H).
2. Lembrete de 2 h é só logístico (data/endereço); não reforça o valor nem pede resposta (D; leitura parcial do texto).
3. **Aviso de ausência não é respeitado** no mesmo dia (casos 533 Rita e 0c do PROGRESSO): lembrete de 2 h saiu depois do aviso; e a Helô respondeu "não localizei consulta" para consulta do mesmo dia (D, registrado e **não investigado**).
4. Consultas de **leads de origem de baixa intenção** recebem o mesmo fluxo, sem leitura de risco (H).
5. **Recuperação de falta**: a Helô trata bem a conversa quando o lead escreve ("Faltou à última avaliação"), mas não encontrei **template ativo** para contato pós-falta; o template "MSG Reagendamento 01" está **inativo** e, se fosse ativado, contraria a própria regra do prompt: oferece lista de motivos ("tempo, trabalho, imprevisto ou outro") e usa "vi na sua ficha" (D). Isso depende de a clínica ter outro mecanismo (equipe, tarefa) que não verifiquei.
6. Aviso: textos antigos inativos (MSG 02–05) contêm "cortesia ... apenas mais 3 disponíveis" (número de vagas) e a pergunta com cardápio de dores; **inativos**, mas não devem ser reativados sem revisão.

## 6. Melhorias recomendadas
| ID | Melhoria | Módulo | Ganho esperado (hipótese) |
| -- | -------- | ------ | ------------------------- |
| M1 | Medir **show-rate por confirmação, origem e antecedência** (painel/relatório) | 13 | Mostra onde o no-show nasce, sem mexer na Helô |
| M2 | Revisar o **texto do lembrete de 24 h e de 2 h** para reforçar valor e pedir resposta, sem "cancelar/remarcar" | 08, 09 | Compromisso mais forte |
| M3 | Lembrete **intermediário** para marcações distantes | 09 | Menos esquecimento |
| M4 | Fazer o lembrete de 2 h **respeitar aviso de ausência do dia** e investigar o "não localizei consulta" | 09 | Corrige falha de coerência já registrada |
| M5 | Acrescentar ao prompt **uma regra curta** de leitura de nível de intenção (6 níveis em 3 linhas) **substituindo** texto existente para não aumentar custo | 03, 12 | Menos agendamento frágil |
| M6 | Retomada **contextualizada por estágio** na régua F1–F7 ou em uma segunda régua (ex.: "escolheu horário e não confirmou") | 10 | Recuperação mais relevante |
| M7 | **Template pós-falta** com tom do prompt (pergunta aberta única, sem "vi na ficha") ou fluxo humano formalizado | 09, 10 | Recuperar faltantes |
| M8 | **Suíte de conversa** (biblioteca de casos rodada contra o prompt) antes de qualquer mudança de prompt | 16, 17 | Evita regressão |
| M9 | Auditoria por amostra (10 conversas/mês por clínica) com a matriz de 15 critérios | 16 | Aprendizado verificável |
| M10 | Marcar na ficha o **motivo/incômodo** informado, para o agendamento carregar contexto até a consulta (e o CRC usar) | 03, 08 | Compromisso e qualidade |
| M11 | Revisar a **diretriz de comunicação** (módulo 11) contra o limite de ~45 palavras e a pergunta obrigatória no fim | 11 | Decidir o trade-off qualidade × custo |

## 7. Onde cada melhoria seria aplicada
| ID | Componente | Tipo | Risco |
| -- | ---------- | ---- | ----- |
| M1 | Painel (Next.js) / SQL de relatório | Leitura | Baixo |
| M2, M3, M7 | `templates` e `follow_up_mensagens` (banco) | Conteúdo; a régua F1–F7 é **intocável** sem autorização | Médio (cliente real) |
| M4 | Workflow de lembretes e `Helô - Agenda` (n8n) | Lógica | Médio-alto |
| M5, M11 | Prompt do `Supervisor1` | Prompt; custo em tokens | Alto (afeta todas as respostas) |
| M6 | `follow_up_mensagens` / novo workflow | Régua | Alto (mensagens automáticas) |
| M8, M9 | Fora da produção (skill e docs) | Processo | Nenhum |
| M10 | `helo_estado` / nó `Gravar ficha` | Dado | Médio |

## 8. O que exige validação antes de implementar
Tudo que toca produção **depende do dono do projeto**. Específicos:
1. **M5 e M11 (prompt):** aprovação do dono; teste com biblioteca de casos (`17`); medição de custo (o prompt atual leva ~11.900 tokens de entrada por resposta; o teto é ~US$ 0,50/dia por cliente); toda adição precisa de corte equivalente.
2. **M2, M3, M6, M7 (textos e régua):** a régua F1–F7 e os templates estão **fora do escopo** por instrução permanente; só mudam com pedido explícito, com texto aprovado pela clínica.
3. **M4:** reproduzir o caso 533 e 0c; mexer em lembrete exige teste com a clínica 18/28.
4. **M10:** definir se o motivo é dado sensível e onde guardá-lo (privacidade).
5. **Tensões a decidir:** (a) a Helô não termina "obrigatoriamente" com pergunta (módulo 11) × produção (pergunta em regra); (b) não sacrificar informação por limite de palavras × limite de ~45 palavras; (c) verificar compromisso × "criar na hora, sem confirmação" (resolvido nos módulos 08/09 deslocando o reforço para antes e depois, não para a escolha).
6. **Clínica 39 × outras:** regras de etapas sem envio, delay e travas devem ser conferidas por clínica antes de generalizar.
7. **Dados reais:** validar hipóteses das seções 4 e 5 com conversas e métricas antes de priorizar.

## 9. Ordem sugerida (sem implementar agora)
1. M8 e M9 (sem risco): rodar a biblioteca e auditar uma amostra para **confirmar ou descartar** as hipóteses das seções 4–5.
2. M1 (medir) → decidir M2/M3/M7 com dados.
3. M4 (correção de coerência registrada).
4. M5/M6/M11 só depois de M8 pronto e do aval do dono.
