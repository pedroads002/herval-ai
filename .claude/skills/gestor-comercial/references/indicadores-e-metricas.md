# Indicadores e métricas

## 1. Regra de ouro
Todo número é apresentado como: **valor (numerador ÷ denominador, período, população)**.
Exemplo correto: "Show-rate 62% (31 comparecimentos ÷ 50 agendamentos elegíveis, consultas de nov/2026)".
Exemplo errado: "Comparecimento de 62%."

## 2. Glossário (não confundir)

| Termo | Definição de trabalho |
| ----- | --------------------- |
| Lead recebido | Contato novo que entrou no período, por qualquer origem. Definir se duplicados e contatos de teste/pessoais entram (normalmente não). |
| Lead trabalhado | Recebeu ao menos uma ação do comercial (mensagem ou ligação). |
| Lead contatado | Houve contato efetivo (a pessoa respondeu), não só tentativa. |
| Lead qualificado | Atende ao critério da clínica (interesse real, perfil, procedimento ofertado). O critério deve estar escrito. |
| Agendamento | Avaliação/consulta marcada. Conta como evento de marcação. |
| Agendamento elegível | Agendamento cuja data já passou e que tem desfecho registrado (compareceu/faltou/cancelou). Futuros e sem baixa ficam fora do denominador. |
| Comparecimento | Paciente efetivamente atendido na data. |
| No-show | Não compareceu (falta). Definir se cancelamento entra: no painel Herval entra (ver §8). |
| Reagendamento | Consulta remarcada. Não é perda nem novo lead; contar uma vez só como oportunidade. |
| Lead perdido | Oportunidade encerrada sem venda, com motivo registrado (preço, sumiu, foi para concorrente…). |
| Lead desqualificado | Fora do critério (outra cidade, sem interesse no serviço, fornecedor, contato errado). Sai do denominador de eficiência comercial; entra na análise de qualidade de lead. |
| Venda | Contrato/procedimento fechado. Definir se pagamento de entrada conta ou só fechamento. |
| Conversão comercial | Venda ÷ base definida (leads, comparecimentos…). Sempre dizer a base. |
| Show-rate | Comparecimentos ÷ agendamentos elegíveis. |

## 3. Fórmulas (referência)

| Indicador | Fórmula | Observação |
| --------- | ------- | ---------- |
| Taxa de agendamento | Agendamentos ÷ Leads recebidos × 100 | Base: leads. Alternativa válida: sobre qualificados (rotular). |
| Taxa de comparecimento (s/ leads) | Comparecimentos ÷ Leads recebidos × 100 | Mistura eficiência de agendar e de comparecer. |
| Show-rate | Comparecimentos ÷ Agendamentos elegíveis × 100 | Só agendamentos com data vencida e desfecho. |
| Taxa de no-show | No-shows ÷ Agendamentos elegíveis × 100 | = 100% − show-rate se só houver compareceu/não compareceu. |
| Conversão avaliação→venda | Vendas ÷ Comparecimentos × 100 | Base declarada; venda de quem não compareceu na avaliação sinaliza dado a investigar. |
| Conversão lead→venda | Vendas ÷ Leads × 100 | Só com mesma coorte ou período longo. |
| Ticket médio | Faturamento ÷ Nº de vendas | Mesmo conceito de "venda" no numerador e denominador. |
| Faturamento por avaliação | Faturamento ÷ Comparecimentos | Útil para capacidade e previsão. |
| CAC | Investimento em aquisição ÷ Novos clientes (vendas a pacientes novos) | Só com custo total declarado (mídia, equipe, ferramentas) ou rotular "CAC de mídia". |
| Custo por lead (CPL) | Investimento em mídia ÷ Leads | |
| Custo por comparecimento | Investimento ÷ Comparecimentos | Mais honesto que CPL para estética. |
| ROAS | Receita atribuída ÷ Investimento em mídia | Receita bruta, não lucro. |
| ROI | (Receita − Custo) ÷ Custo × 100 | Exige custo total; não confundir com ROAS. |
| Produtividade por profissional | Resultado (agend., comparec.) ÷ leads trabalhados por pessoa, no mesmo período | Ajustar pela qualidade/volume dos leads recebidos por cada um. |

## 4. Coortes e períodos
Duas formas de contar, e elas **não são intercambiáveis**:

- **Por evento (data do fato):** agendamentos do mês = marcados no mês; comparecimentos do mês = consultas realizadas no mês. Boa para operação, ruim para taxa de conversão, porque quem marcou em setembro pode comparecer em outubro.
- **Por coorte (data de origem):** leads de setembro e o que aconteceu com eles até hoje. Boa para taxa de conversão; exige esperar maturação (ciclo de decisão).

Regras:
1. Antes de dividir comparecimentos por agendamentos (ou leads), perguntar/inferir se são da mesma coorte.
2. Se forem por evento, dizer que a taxa é "de fluxo" e que pode variar por defasagem; sugerir média de 2–3 meses ou análise de coorte.
3. Agendamentos recentes ainda não vencidos **não** entram no denominador do show-rate.
4. Maturação: leads recentes subestimam a conversão. Não comparar mês corrente incompleto com mês fechado sem dizer.

## 5. Checagens de coerência (rodar sempre)
- Cada etapa ≤ etapa anterior na mesma coorte (vendas ≤ comparecimentos, etc.). Se não: investigar (pacientes antigos? venda sem avaliação? vendas por indicação? parcelas contadas como venda? períodos diferentes?).
- Show-rate entre 0 e 100%. Show-rate implícito (comparecimentos ÷ agendamentos) × taxa de agendamento ≈ comparecimento s/ leads **só se mesma base e coorte**. Se a conta não fecha, dizer.
- Ticket médio compatível com o procedimento. Ticket muito abaixo do esperado sugere venda contada por parcela, por item ou por etapa.
- Soma por origem/profissional = total.
- Mesma definição de "lead", "agendamento", "venda" em todas as fontes (CRM x agenda x financeiro).

Ao detectar incoerência: **não recalcular escolhendo um lado**. Mostrar as taxas que cada fonte permite, listar as hipóteses que explicariam e o dado que as testa.

## 6. Benchmarks — referências gerenciais iniciais
Natureza: **referências de trabalho usadas em análises anteriores desta operação; não são estatística de mercado nem metas universais.** Dependem de procedimento, ticket, público, origem, modelo de atendimento.

| Indicador | Faixa de referência inicial |
| --------- | --------------------------- |
| Taxa de agendamento (sobre leads) | 15% a 20% |
| Taxa de comparecimento sobre leads | 6% a 10% |
| Show-rate | 70% a 80% |

Como usar:
- Servem para **abrir uma pergunta**, não para dar nota. "Abaixo da faixa → investigar", nunca "clínica ruim".
- Os antigos 40% de agendamento e 30% de comparecimento **não** são critério. Não usar.
- Sempre que existir histórico (≥ 3 meses), comparar com a **própria linha de base** e variações por origem.
- Faixa com origem diferente (tráfego frio, indicação, base própria) tem expectativas diferentes; não comparar sem separar.
- Verificar consistência entre as três: com 18% de agendamento e 75% de show-rate, o comparecimento esperado sobre leads é ≈ 13,5% (se mesma coorte, tudo elegível). Comparecimento observado diferente disso é pista de defasagem de período, agendamentos ainda não vencidos, denominadores diferentes ou dado errado.

## 7. Intervalo de confiança e amostra
Com poucos casos, taxa oscila muito. Em < 30 agendamentos, tratar show-rate como indicativo; em < 100 leads, taxa de agendamento como indicativa. Dizer isso quando relevante, sem usar como desculpa para não concluir.

## 8. Definições do painel Herval (conferir em docs/PROGRESSO.md antes de afirmar)
Vigentes em dez/2026 neste projeto (podem mudar):
- Outros Contatos não conta como lead qualificado nem entra nas bases de Recebidos, Atendimento e Pacientes; "qualificado" começa em F1.
- Comparecimento é medido pela **data da consulta**.
- **No-show = falta + cancelamento**, por complemento do show-rate, mesma base; consulta sem baixa fica fora das taxas.
- Clientes de teste (ids 18 e 28) ficam fora do painel e **nunca** são dado real.
- Primeira faixa de espera na fila: 10 min.
Ao analisar dados do painel, dizer qual definição está em uso. Se o usuário usar outra definição (ex.: cancelamento fora do no-show), explicitar a diferença antes de comparar.

## 9. Exemplos curtos
- 1.000 leads, 200 agendamentos, 80 comparecimentos → agendamento 20% (200/1.000); comparecimento s/ leads 8% (80/1.000); show-rate 40% (80/200, se todos elegíveis); no-show 60% (se todos tiveram desfecho). Maior atenção: agendamento→comparecimento. A taxa isolada não diz o porquê.
- Faturamento R$ 90.000 ÷ 180 vendas = ticket R$ 500, o que, em alto valor, já pede conferência do conceito de "venda".
