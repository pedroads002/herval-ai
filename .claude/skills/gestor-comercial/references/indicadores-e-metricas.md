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

## 6. Benchmarks — dois modelos comerciais independentes

Antes de aplicar qualquer régua, identificar o modelo da clínica: a avaliação é
**gratuita** ou **paga antecipadamente** (cobrada antes do dia do atendimento)?
Perguntar se não estiver nos dados — nunca presumir pelo ticket do procedimento nem
pelo histórico de outra clínica. Não existe uma terceira categoria de consulta paga
só no dia do atendimento; não faz parte da operação atual da agência, não criar essa
régua. Os dois modelos **não se misturam**: têm barreira de entrada e comportamento
comercial diferentes, e aplicar a régua errada distorce o diagnóstico.

### 6.1 Modelo A — consulta gratuita (ou cortesia)
Natureza: **referências gerenciais internas preliminares da Herval Marketing**, não
estatística de mercado nem meta universal.

| Indicador | Faixa de referência inicial |
| --------- | --------------------------- |
| Taxa de agendamento (sobre leads) | 15% a 20% |
| Taxa de comparecimento sobre leads | 6% a 10% |
| Show-rate | 70% a 80% |

Interpretar as três **em conjunto** — nunca classificar uma operação como saudável
por bater só um indicador; ver §6.5 para a checagem de consistência e identificar o
gargalo real. Os antigos 40% de agendamento e 30% de comparecimento **não** são
critério; não usar. Consulta gratuita **não** recebe segmentação por valor (não há
preço para enquadrar).

### 6.2 Modelo B — consulta paga antecipadamente (por faixa de valor)
Segmentar pelo **valor cobrado pela avaliação** (não pelo ticket do procedimento).
Referências gerenciais preliminares da metodologia Herval Marketing, não médias de
mercado comprovadas.

| Categoria | Faixa de valor da avaliação | Agendamento mínimo | Show-rate mínimo | Comparecimento sobre leads esperado (nos mínimos) |
| --------- | ---------------------------- | ------------------- | ----------------- | --------------------------------------------------- |
| 1 | R$ 1 a R$ 99 | 15% | 75% | 11,25% |
| 2 | R$ 100 a R$ 199 | 12% | 75% | 9% |
| 3 | R$ 200 ou mais | 10% | 75% | 7,5% |

O show-rate mínimo (75%) é comum às três faixas — não presumir que preço maior
implica show-rate maior, nem que preço menor implica maior agendamento sempre; são
referências, não lei. O comparecimento esperado é **derivado** (agendamento mínimo ×
show-rate mínimo), não um dado observado — serve só para checar consistência (§6.5).
Não aplicar a mesma régua a uma clínica de R$ 50 e outra de R$ 300: cada categoria
tem seu próprio piso. Preferir sempre a linha de base da própria clínica quando
houver histórico (3–6 meses, de preferência).

### 6.3 Fatores de contexto (explicam o resultado; não ajustam o benchmark)
O valor da consulta não decide uma operação isoladamente. Contextualizar sempre com:
ticket médio do procedimento principal; autoridade e posicionamento do profissional;
percepção de valor transmitida ao público; qualidade dos leads; origem dos leads e
campanhas; intenção de compra; complexidade do procedimento; modalidade da avaliação
(presencial ou on-line) e valor cobrado em cada uma; se a consulta é ou não abatida
do procedimento; região e perfil socioeconômico do público; velocidade de resposta;
qualidade da abordagem comercial; contorno de objeções; capacidade de comunicação e
persuasão. Esses fatores **contextualizam o diagnóstico**; nunca geram desconto ou
ajuste percentual arbitrário no número do benchmark.

### 6.4 Mesma clínica com valores ou modalidades diferentes
Clínica com, por exemplo, avaliação on-line de R$ 130 e presencial de R$ 260: são
**duas operações para fins de benchmark**. Sempre que os dados permitirem, calcular
agendamento, show-rate e comparecimento sobre leads **separados por modalidade**,
cada um na categoria do seu próprio valor (R$ 130 → Categoria 2; R$ 260 →
Categoria 3). Não consolidar as duas automaticamente e comparar o resultado único
com apenas uma das faixas. Sem dados suficientes para separar, apresentar o
consolidado **e declarar essa limitação** explicitamente — não enquadrar o
consolidado em nenhuma categoria única. Esta segmentação não existe no modelo
gratuito (§6.1).

### 6.5 Consistência entre as taxas (rodar sempre, os dois modelos)
Verificar se agendamento × show-rate ≈ comparecimento sobre leads (mesma coorte,
tudo elegível). Exemplos: 18% de agendamento e 75% de show-rate → comparecimento
esperado sobre leads ≈ 13,5%; nos mínimos da Categoria 1 (15% × 75%) → 11,25%; da
Categoria 2 (12% × 75%) → 9%; da Categoria 3 (10% × 75%) → 7,5% (são os valores já
nas tabelas acima). Comparecimento observado diferente do esperado é pista de
defasagem de período, agendamentos ainda não vencidos no denominador, denominadores
diferentes entre as taxas ou dado errado — investigar antes de concluir qualquer
coisa, nunca escolher arbitrariamente qual número está certo.

### 6.6 Desfechos: comparecimento, no-show, cancelamento, reagendamento, pendente
- Comparecimento e no-show são **desfechos diferentes**; cancelamento não entra
  automaticamente como no-show — depende da definição vigente (ver §8 para a
  definição em uso no painel Herval).
- Reagendamento não é falta nem lead novo: é o mesmo agendamento adiado — identificar
  para não contar duas vezes nem como no-show.
- Agendamento sem data vencida (pendente) não é falta: fica fora do denominador até
  ter desfecho (ver §4, "Agendamento elegível").
- Show-rate e no-show sempre usam **agendamentos elegíveis da mesma coorte**.
- Quando os únicos desfechos possíveis forem comparecimento/no-show, os percentuais
  são complementares na base elegível (somam 100%). Havendo outros desfechos
  (cancelamento tratado em separado, reagendado, ainda pendente), mostrar a
  composição completa — não forçar a soma de só dois desfechos a 100%.
- Taxa de comparecimento sobre leads é sempre calculada com **dado real**; nunca
  estimada a partir de agendamento × show-rate como se fosse observação (essa conta
  serve só para checar consistência, §6.5).

### 6.7 Quatro níveis de desempenho
1. Abaixo do mínimo aceitável.
2. Dentro do mínimo aceitável.
3. Bom desempenho.
4. Excelente desempenho.

Os mínimos de cada modelo/categoria (§6.1, §6.2) são o piso dos níveis 1↔2. As
faixas de "bom" e "excelente" ainda não têm histórico suficiente desta metodologia
para serem validadas — tratar como **hipótese gerencial**, nunca como padrão fechado,
até existir dado de várias clínicas no mesmo modelo/categoria por período suficiente.
Nunca: transformar um resultado excepcional em obrigação geral para outras clínicas;
normalizar um resultado ruim só porque a clínica tem dificuldades específicas;
confundir benchmark com meta contratual ou meta individual de colaborador.

### 6.8 Como usar (os dois modelos)
- Servem para **abrir uma pergunta**, não para dar nota. "Abaixo do mínimo →
  investigar", nunca "clínica ruim".
- Não misturar consulta gratuita com paga antecipadamente, nem aplicar a régua de uma
  à outra; segmentação por valor só na paga.
- Resultado ruim de uma clínica nunca é benchmark saudável para outra (isolamento,
  `isolamento-multicliente.md`); resultado excepcional nunca é obrigação universal.
- Nenhuma média de mercado nem percentual arbitrário fora do que está documentado
  aqui.
- Sempre que existir histórico (≥ 3 meses, idealmente 3–6), comparar com a **própria
  linha de base** da clínica e variações por origem/modalidade, antes da faixa geral.
- Consolidar taxas pelos denominadores e volumes reais, nunca por média simples de
  percentuais mensais.
- Faixa com origem diferente (tráfego frio, indicação, base própria) tem expectativas
  diferentes; não comparar sem separar.
- Faltando informação, dizer exatamente o que é possível concluir e o que não pode
  ser calculado — nunca inventar o indicador que falta (ex.: só comparecimentos sem
  total de agendamentos permite comparecimento sobre leads se houver volume de leads;
  não permite estimar show-rate).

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
