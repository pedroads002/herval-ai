# 13 — Métricas e performance da CRC

Definições completas, fórmulas, coortes, checagens de coerência e relatórios estão em
`gestor-comercial` (`references/indicadores-e-metricas.md`). Aqui fica a **leitura da CRC**
e como evitar erros de denominador. Em caso de divergência, vale o gestor-comercial e as
definições vigentes do painel (`docs/PROGRESSO.md`).

## Definições (denominador sempre explícito)
| Indicador | Fórmula | Observação |
| --------- | ------- | ---------- |
| Leads recebidos | contagem no período | Sem duplicados nem teste; Outros Contatos fora das bases do painel |
| Leads trabalhados | leads com ao menos uma resposta da CRC/Helô | Base da taxa de contato |
| Taxa de contato | leads com resposta do lead ÷ leads trabalhados (ou recebidos, declarar) | Declarar a base |
| Taxa de qualificação | qualificados ÷ leads (o critério deve estar escrito) | No painel, "qualificado" começa em F1 |
| Taxa de agendamento | agendamentos ÷ leads | Agendar ≠ comparecer |
| Taxa de comparecimento | comparecimentos ÷ leads (denominador declarado no relatório) | No painel, por data da consulta |
| **Show-rate** | comparecimentos ÷ agendamentos que **deveriam ocorrer no período** (vencidos e com baixa) | Consulta sem baixa fica fora e gera alerta |
| **No-show** | 1 − show-rate, na mesma base | No painel: falta + cancelamento |
| Taxa de reagendamento | reagendamentos ÷ agendamentos (declarar coorte) | Reagendar não é nova oportunidade |
| Conversão avaliação→venda | vendas ÷ comparecimentos | Venda > comparecimento = dado errado |
| Receita gerada | soma das vendas | Declarar definição de venda |
| Tempo de resposta | da chegada ao primeiro contato (mediana + % na meta) | No painel: até o primeiro contato |
| Tempo até agendamento | da chegada à marcação | Por origem |
| Motivos de perda | distribuição por categoria | Lista fechada |
| Origem, profissional, procedimento, campanha | recortes | Com volume mínimo |

**Nunca misturar denominadores** nem comparar taxas calculadas com bases diferentes
(show-rate sobre elegíveis × comparecimento sobre leads). Agendamento e comparecimento
podem ser coortes diferentes.

## Leitura específica da CRC (qualidade, não só volume)
- Comparar **comparecimento por lead recebido** e show-rate, não só agendamentos.
- Show-rate de **confirmados × não confirmados** (valor da confirmação).
- Agendamentos por origem de baixa intenção (risco de falta).
- Tempo de resposta e tempo até agendamento: lentidão derruba a conversão.
- Qualidade do agendamento (proxy): quantos agendamentos têm incômodo registrado e
  conexão na conversa (amostra auditada com `16`).
- Reagendamentos e cancelamentos por motivo.

## Contexto antes de interpretar
Ticket, origem do tráfego, política de avaliação (cobrada ou cortesia), maturidade
comercial, capacidade operacional (agenda), qualidade dos leads, sazonalidade, mudança de
processo. **Benchmarks são referência gerencial inicial, não verdade universal**
(agendamento 15–20%, comparecimento sobre leads 6–10%, show-rate 70–80%); a comparação
correta é com a linha de base da própria clínica.

## Gargalo sem culpado
1. Localizar a etapa com maior perda relativa e absoluta.
2. Listar hipóteses nas cinco frentes: aquisição, oferta, qualificação, atendimento, agenda.
3. Dizer o dado que testa cada uma.
4. Só então recomendar.
Nunca atribuir o resultado negativo à CRC por padrão; nunca decidir sobre pessoa com um
único indicador (esforço ≠ produtividade ≠ competência ≠ resultado).

## Dados de teste
Clientes 18 e 28 ficam fora de qualquer análise.

## Erros comuns
- Comparar show-rate com comparecimento sobre leads.
- Usar benchmark como meta.
- Atribuir queda de comparecimento ao lembrete sem separar origem e antecedência.
- Contar reagendamento como novo agendamento.
