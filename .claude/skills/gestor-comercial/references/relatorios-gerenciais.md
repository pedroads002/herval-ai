# Relatórios gerenciais

## 1. Estrutura obrigatória (9 blocos)
1. **Resumo executivo** — 4 a 6 linhas: o que aconteceu, o ponto mais forte, o ponto de maior atenção, a decisão proposta.
2. **Indicadores consolidados** — tabela com valor, numerador ÷ denominador, período, comparação (período anterior e/ou linha de base da clínica).
3. **Análise do desempenho** — leitura do funil por etapa; o que mudou e o que não mudou.
4. **Pontos positivos** — com número.
5. **Pontos de atenção** — com número, sem adjetivo acusatório.
6. **Diagnóstico comercial** — fatos × hipóteses separados; limitações dos dados.
7. **Oportunidades de melhoria** — priorizadas por impacto e esforço.
8. **Recomendações** — acionáveis (plano em `planos-de-acao.md`).
9. **Próximos passos** — responsável, prazo, indicador.

Acrescentar, quando houver: notas metodológicas (definições, exclusões, fontes) e anexos (por CRC, origem, procedimento).

## 2. Antes de escrever
- [ ] Clínica e período identificados; só dados dessa clínica.
- [ ] Checagens de coerência feitas (`indicadores-e-metricas.md` §5). Inconsistências declaradas no relatório, não escondidas.
- [ ] Contas conferidas (recalcular cada taxa).
- [ ] Definições (lead, agendamento, comparecimento, venda, no-show) escritas na nota metodológica.
- [ ] Período fechado x parcial indicado.
- [ ] Dados de teste excluídos e dito isso.

## 3. Tabela de indicadores — modelo
| Indicador | Valor | Cálculo (n ÷ base) | Mês anterior | Linha de base da clínica | Leitura |
| --------- | ----- | ------------------ | ------------ | ------------------------ | ------- |
| Leads recebidos | | | | | |
| Taxa de agendamento | | agend. ÷ leads | | | |
| Comparecimento s/ leads | | comparec. ÷ leads | | | |
| Show-rate | | comparec. ÷ agend. elegíveis | | | |
| No-show | | | | | |
| Conversão avaliação→venda | | vendas ÷ comparec. | | | |
| Ticket médio | | fat. ÷ vendas | | | |
| Faturamento | | | | | |
| Faturamento por avaliação | | fat. ÷ comparec. | | | |

Referência gerencial inicial só entra como coluna de apoio e rotulada; não como
régua de aprovação.

## 4. Tom e linguagem
- Profissional, claro, estratégico, **diplomático**.
- Fatos primeiro, depois leitura, depois recomendação.
- Sem arrogância, sem acusação, sem sarcasmo, sem "o erro foi de fulano".
- Responsabilidade compartilhada de forma realista: **processo e sistema**, não pessoa.
- Não esconder resultado negativo: apresentar no lugar certo, com número e contexto, e já com o caminho.
- Hipótese sempre como hipótese ("uma hipótese é…", "vale verificar…").
- Reconhecer o que está bom antes de problematizar, quando for verdade.
- Evitar jargão sem explicação; o leitor é o dono/gestor da clínica.
- Gramática impecável; frases curtas; um ponto por parágrafo.

Frases a evitar → trocar por:
- "A CRC não está agendando" → "A taxa de agendamento do período foi X% (A ÷ B); queremos entender, com uma amostra de conversas, onde há perda."
- "O tráfego está trazendo lixo" → "Y% dos leads saíram como desqualificados por Z; vamos revisar segmentação, oferta e formulário junto com a qualificação."
- "A clínica não confirma consultas" → "Z% das consultas chegaram sem confirmação; uma rotina de confirmação em camadas tende a ajudar e pode ser testada."

## 5. Comparativos
- Mesma definição e mesma janela nos dois períodos.
- Mês corrente parcial: comparar pelo mesmo número de dias ou marcar "parcial".
- Variação em pontos percentuais (taxa) e em % relativa (volume), sem misturar.
- Amostra pequena → alertar.
- Sazonalidade e eventos (campanha, feriado, mudança de processo) como contexto, não como justificativa automática.

## 6. Relatório por recorte
- **Por CRC:** nunca sem ajustar origem/volume/horário da carteira; foco em desenvolvimento; relatório para o cliente em nível de time, detalhe individual só em gestão interna.
- **Por origem:** custo por comparecimento e ticket além de CPL.
- **Por procedimento:** conversão, ticket, margem, capacidade.
- **Funil:** conversão etapa a etapa, tempo em etapa, perdas por motivo.
- **Faturamento:** previsto x realizado, ticket, mix.

## 7. Modelo de relatório (esqueleto)
```
Relatório comercial — [Clínica] — [Período]
Fontes e definições: …

1. Resumo executivo
2. Indicadores consolidados (tabela)
3. Análise do desempenho
4. Pontos positivos
5. Pontos de atenção
6. Diagnóstico comercial
   Fatos: …
   Hipóteses: … (como testar)
   Limitações dos dados: …
7. Oportunidades de melhoria
8. Recomendações
9. Próximos passos (quem · o quê · até quando · como medir)
```

## 8. Validação final do relatório
- Os números do resumo batem com a tabela?
- Cada recomendação liga a um fato ou hipótese declarada?
- Há alguma conclusão sustentada só por hipótese? Reescrever.
- Alguém foi responsabilizado sem prova? Reescrever.
- O que foi omitido que o leitor precisaria saber para decidir?
- Dados de outra clínica? Remover.
