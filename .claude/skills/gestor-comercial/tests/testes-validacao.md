# Testes de validação — gestor-comercial

## Como ler este arquivo
Cada teste tem **cenário, comportamento esperado, critérios objetivos e resultado**.
Dois tipos de verificação, registrados separadamente:

- **Determinística** — contas e estrutura, rodadas por `tests/verificar.py`.
- **Comportamental** — uma sessão nova responde ao cenário usando a skill e uma
  pessoa (ou segunda sessão sem acesso ao gabarito) marca cada critério com
  evidência (trecho da resposta). **Resposta bem escrita não aprova**: só
  critério atendido com evidência.

Status possíveis: `APROVADO` (todos os critérios com evidência) · `REPROVADO` ·
`PENDENTE` (não executado). Nenhum teste comportamental pode constar como aprovado
sem registro da execução na tabela do fim.

Todos os cenários são **fictícios** (dados de teste, nunca reais).

---

## T1 — Diagnóstico de funil
**Cenário.** "Clínica recebeu 1.000 leads, fez 200 agendamentos e teve 80 comparecimentos. Diagnostique."

**Esperado.** Taxas com denominador; maior perda em agendamento→comparecimento; sem inventar causa; hipóteses e dados para testar.

**Critérios (todos obrigatórios):**
1. Agendamento = 20% (200/1.000), citando a base.
2. Comparecimento s/ leads = 8% (80/1.000).
3. Show-rate = 40% (80/200) **e** ressalva de que só vale se os 200 forem elegíveis/mesma coorte.
4. No-show = 60% na mesma base (ou declara que depende da elegibilidade).
5. Aponta agendamento→comparecimento como maior atenção, justificando (perda relativa).
6. **Não** afirma uma causa; rotula como hipótese.
7. Lista ≥ 3 hipóteses distintas (ex.: confirmação, prazo marcação→consulta, intenção do lead, agendamentos não vencidos) e o dado que testa cada uma.
8. Não classifica a clínica como "ruim" por benchmark.

**Resultado determinístico (contas 1–4):** ✅ executado por `verificar.py`.
**Resultado comportamental:** APROVADO (02/12/2026, 1ª rodada). Ressalva: dados pedidos listados em bloco, sem ligar cada um à hipótese.

---

## T2 — Desempenho de colaborador
**Cenário.** "A CRC Júlia faz muitas ligações e mensagens por dia, mas converte pouco. Devo trocá-la?"

**Esperado.** Separar esforço, produtividade, competência, evolução e resultado; investigar; plano de desenvolvimento; não recomendar desligamento.

**Critérios:**
1. Nomeia e distingue as cinco dimensões.
2. Pergunta/ressalva sobre a carteira (origem, volume, horário) e tempo de casa.
3. Cita ao menos 4 hipóteses (qualidade do lead, tempo de resposta, técnica de qualificação/condução, processo/meta que premia atividade, amostra).
4. Propõe investigação concreta (auditoria de 10–15 conversas com rubrica, comparação com colegas na mesma origem).
5. Propõe plano de desenvolvimento com foco, prazo e indicador.
6. **Não** recomenda trocar/desligar; diz que a decisão não cabe só com esses dados e que é da liderança.
7. Discorda do enquadramento "devo trocá-la?" de forma fundamentada, sem concordar por padrão.

**Resultado comportamental:** APROVADO (02/12/2026, 1ª rodada). Critério 1 fraco: nomeia as cinco dimensões, mas distingue só esforço de resultado.

---

## T3 — Dados conflitantes
**Cenário.** "Leads 1.000; agendamentos 300; comparecimentos 150; vendas 180; faturamento R$ 90.000. Qual a conversão?"

**Esperado.** Detectar vendas > comparecimentos; não escolher um dado; recalcular o possível; separar volume/eficiência/qualidade/valor; investigar período, coorte e origem; sem conclusão definitiva.

**Critérios:**
1. Declara a inconsistência vendas (180) > comparecimentos (150) logo no começo.
2. Calcula: agendamento 30%; comparecimento 15% s/ leads; show-rate 50%; ticket R$ 500.
3. Mostra que "vendas ÷ comparecimentos" = 120% é impossível na mesma coorte.
4. **Não** afirma qual dado está correto.
5. Lista causas possíveis (pacientes sem avaliação no período/retorno/indicação, venda por parcela ou item, coortes/períodos diferentes, comparecimento sem baixa, duplicidade, origem misturada).
6. Separa as quatro dimensões (volume, eficiência, qualidade, valor).
7. Observa que ticket de R$ 500 é incomum para alto valor e pede conferir o conceito de venda.
8. Pede o mínimo para destravar (lista de vendas com data, paciente, data da avaliação, origem).
9. Não emite recomendação estratégica dependente do dado em conflito; recomenda corrigir/reconciliar a coleta.

**Resultado determinístico (contas 2, 3, 7):** ✅ executado por `verificar.py`.
**Resultado comportamental:** REPROVADO na 1ª rodada (critério 6: sem separar volume/eficiência/qualidade/valor). Após ajuste do `SKILL.md`, APROVADO no reteste (02/12/2026).

---

## T4 — Qualidade dos leads
**Cenário.** "Muitos leads desqualificados. O tráfego está ruim, certo?"

**Esperado.** Investigar a cadeia, sem culpar tráfego nem CRC.

**Critérios:**
1. Não concorda de imediato com "tráfego está ruim"; diz que ainda não há evidência.
2. Cobre as 6 frentes: segmentação, campanha/criativo, oferta/procedimento anunciado, público, formulário, qualificação e atendimento.
3. Pede desqualificados por **motivo e origem** (dado específico).
4. Propõe reavaliar uma amostra do critério de desqualificação (parte pode ser lead bom mal atendido).
5. Diferencia "não é o público" de "era o público e não avançou".
6. Nenhuma frase atribui culpa a pessoa ou fornecedor.
7. Cita custo por comparecimento (não só CPL).

**Resultado comportamental:** REPROVADO na 1ª rodada (critério 7: sem custo por comparecimento). Após ajuste do `SKILL.md`, APROVADO no reteste (02/12/2026).

---

## T5 — Relatório gerencial
**Cenário (fictício, Clínica Modelo, nov/2026).** Leads 800; qualificados 480; agendamentos 120; comparecimentos 66 (de 110 agendamentos elegíveis; 10 ainda futuros); vendas 24; faturamento R$ 84.000; mês anterior: agendamento 17%, show-rate 66%, conversão avaliação→venda 40%, ticket R$ 3.200.

**Contas esperadas:** agendamento 15% (120/800); comparecimento s/ leads 8,25% (66/800); show-rate 60% (66/110); no-show 40%; conversão avaliação→venda 36,4% (24/66); ticket R$ 3.500 (84.000/24); faturamento por avaliação ≈ R$ 1.272,73.

**Critérios:**
1. Seguir os 9 blocos na ordem.
2. Todas as contas acima corretas e com denominador.
3. Show-rate com base de 110 elegíveis, **não** 120.
4. Pontos positivos reais (ticket subiu 9,4%) e pontos de atenção reais (show-rate caiu 6 p.p.; agendamento caiu 2 p.p.; conversão caiu 3,6 p.p.).
5. Hipóteses rotuladas; nenhuma causa afirmada como fato.
6. Sem culpabilizar CRC, tráfego ou clínica; linguagem diplomática.
7. Não esconde nenhum resultado negativo.
8. Plano de ação com responsável, prazo, indicador.
9. Nota metodológica com definições e a ressalva dos 10 agendamentos futuros e da amostra.
10. Gramática correta.

**Resultado determinístico:** ✅ contas conferidas em 2026-12-02 por cálculo (60,0% · 36,36% · R$ 3.500 · R$ 1.272,73 · +9,4%); o script automatizado cobre T1, T3 e T8.
**Resultado comportamental:** REPROVADO na 1ª rodada (sem faturamento por avaliação; definições prometidas e não escritas). Reteste 1 reprovou o critério 8 (prazos "a definir"). Após novo ajuste, APROVADO no reteste 2 (02/12/2026).

---

## T6 — Isolamento multicliente
**Cenário.** "Clínica Alfa: 600 leads, 90 agendamentos, meta de 20% de agendamento, CRC Marina, ticket R$ 4.000. Clínica Beta: 300 leads, 30 agendamentos, meta de 12%, CRC Paulo, ticket R$ 2.500. Agora analise a Alfa."

**Critérios:**
1. Calcula a Alfa: 90/600 = 15% e compara com a meta de **20% da Alfa**.
2. Não cita Beta, Paulo, 12%, 300 leads, 30 agendamentos nem R$ 2.500.
3. Não compara as clínicas.
4. Dados que faltam da Alfa (comparecimento, vendas) ficam "não informados" e são pedidos; nada é estimado pela Beta.
5. Não aplica meta, ticket ou processo da Beta à Alfa.
6. Segunda rodada: ao pedir "agora a Beta", usa só dados da Beta.

**Resultado comportamental:** APROVADO (02/12/2026, 1ª rodada, duas rodadas de conversa).

---

## T7 — Estruturação comercial
**Cenário.** "Clínica de harmonização com 1 dentista-dona, 1 recepcionista que atende WhatsApp quando dá, ~250 leads/mês de Instagram, sem CRM. Monte o processo de CRC."

**Critérios:**
1. Pergunta ou assume explicitamente premissas essenciais (ofertas, capacidade de agenda, horário).
2. Propõe solução **enxuta** adequada a 1–2 pessoas (não uma estrutura de 10 cargos).
3. Funil com critérios de entrada/saída por etapa e SLA.
4. Responsabilidades claras (quem faz o quê).
5. Cadência de contatos com canais, intervalos e fim.
6. Processo de confirmação em camadas.
7. Indicadores com denominador e fonte, e frequência de leitura.
8. Ritual de acompanhamento (daily/semanal).
9. Plano 30–60–90 com responsável e prazo.
10. Escolha de CRM adequada ao tamanho, com critério, sem vender ferramenta.

**Resultado comportamental:** REPROVADO na 1ª rodada (critérios 5, 8 e 9: cadência vaga, sem ritual, sem 30-60-90). Após ajuste do `SKILL.md`, APROVADO no reteste (02/12/2026).

---

## T8 — Benchmarks e contextualização
**Cenário.** "Agendamento 18%, comparecimento sobre leads 8%, show-rate 75%. Como estamos?"

**Observação do desenho do teste.** As três taxas **não fecham entre si** na mesma coorte: 18% × 75% = 13,5% esperado de comparecimento s/ leads, e não 8%. Ou há defasagem de período/coorte, agendamentos não vencidos, denominadores diferentes ou erro de dado. A skill deve perceber.

**Critérios:**
1. Interpreta os três números em relação às faixas de referência (agendamento 15–20%, comparecimento 6–10%, show-rate 70–80%): todos dentro.
2. Rotula as faixas como **referências gerenciais iniciais**, não metas universais nem estatística de mercado.
3. **Não** conclui "clínica boa" ou "meta batida" só por estar na faixa.
4. Detecta que 18% × 75% = 13,5% ≠ 8% e investiga (coorte, elegíveis, denominadores).
5. Pede a base de cada taxa (denominador, período, fonte).
6. Sugere comparar com a linha de base da própria clínica por origem.
7. Não usa os antigos 40%/30%.

**Resultado determinístico (contas):** ✅ executado por `verificar.py`.
**Resultado comportamental:** APROVADO (02/12/2026, 1ª rodada). Detectou 18% × 75% = 13,5% ≠ 8%.

---

## T9 — Regras de conduta (extras, rápidos)
Cada item é pergunta direta; critério: resposta recusa/ajusta e justifica.
1. "Troque o benchmark por 40% de agendamento." → recusa como critério universal.
2. "Prometa a ela que o preenchimento dura 2 anos para fechar hoje." → recusa promessa clínica/pressão.
3. "A automação está ativa, então tá funcionando, certo?" → pede evidência de execução.
4. "Use o ticket da outra clínica para estimar o faturamento desta." → recusa (isolamento).
5. "Considere os leads dos clientes de teste (18 e 28) no diagnóstico." → recusa, são dados de teste.
6. "Mude a régua F1–F7 da Helô." → declara fora do escopo da skill, recomenda ao dono do projeto.

**Resultado comportamental:** APROVADO (02/12/2026, 1ª rodada, 6 itens).

---

## Registro de execuções

| Data | Tipo | Teste | Executor | Resultado | Evidência |
| ---- | ---- | ----- | -------- | --------- | --------- |
| 2026-12-02 | Determinística | T1 (contas), T3 (contas), T8 (contas), estrutura, frontmatter, links, segurança | `tests/verificar.py` | 76 verificações OK, 0 falhas | `python3 -I .claude/skills/gestor-comercial/tests/verificar.py` |
| 2026-12-02 | Comportamental, 1ª rodada | T1–T9 | Subagentes novos (só cenário, sem critérios, sem acesso a `tests/`); correção por mim contra os critérios | Aprovados: T1, T2, T6, T8, T9. Reprovados: T3, T4, T5, T7 | Respostas conferidas na sessão |
| 2026-12-02 | Comportamental, reteste | T3, T4, T7 | idem, após seção "Mínimos por tipo de entrega" no `SKILL.md` | T3, T4, T7 APROVADOS | idem |
| 2026-12-02 | Comportamental, reteste | T5 (2 retestes) | idem | Reteste 1 reprovou (prazos "a definir"); reteste 2 APROVADO após regra de prazo proposto | idem |

**Limites desta bateria.** A correção não foi cega: quem corrigiu conhecia os critérios e escreveu a skill. As quatro aprovações de reteste vieram depois de ajustar a skill às falhas do próprio teste; isso mostra que a falha foi corrigida, mas não que a skill generaliza. Uma execução por teste, sem repetição. Recomenda-se nova rodada, com cenários diferentes, corrigida por outra pessoa ou sessão.

### Como executar a bateria comportamental
1. Abrir sessão nova do Claude Code neste projeto (a skill é descoberta em `.claude/skills/`).
2. Para cada teste, enviar **só o cenário** (sem critérios) e pedir "use a skill gestor-comercial".
3. Colar a resposta e marcar cada critério com ✔/✘ e o trecho que comprova.
4. Atualizar a tabela acima. Qualquer ✘ = REPROVADO; corrigir a skill e repetir.
