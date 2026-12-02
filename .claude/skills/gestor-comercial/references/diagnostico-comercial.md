# Diagnóstico comercial

## 1. Roteiro (9 etapas)

1. **Problema** — reescrever o pedido como uma pergunta mensurável. "Vendemos pouco" → "Por que a conversão avaliação→venda de out/26 caiu de X para Y?". Se o problema for vago, fazer no máximo 3 perguntas.
2. **Dados** — listar o que foi dado: fonte, período, definições. Validar com as checagens de coerência (`indicadores-e-metricas.md` §5). Marcar o que falta.
3. **Diagnóstico** — calcular as taxas por etapa com denominador explícito; comparar com a linha de base da clínica e, só como pergunta, com a referência gerencial. Achar **o degrau de maior perda relativa e absoluta** (as duas, porque 90% de perda em etapa pequena importa menos que 40% em etapa grande).
4. **Causas** — para cada hipótese: o que a sustenta, o que a contradiz, que dado a testaria. Classificar: *comprovado / provável / possível / sem evidência*.
5. **Prioridade** — ordenar por impacto estimado × facilidade × evidência. Resolver primeiro o gargalo mais a montante com maior perda e evidência; corrigir etapa seguinte não adianta se a anterior está falha por dado errado.
6. **Decisão** — recomendar um caminho e dizer por que descarta os outros.
7. **Execução** — plano (`planos-de-acao.md`).
8. **Mensuração** — indicador, base, meta, janela de leitura, quem mede.
9. **Revisão** — data marcada, critério de manter/ajustar/abandonar.

## 2. Separar os tipos de afirmação
Em qualquer diagnóstico escrito, rotular:
- **Fato:** vem do dado, com fonte. "Show-rate de 40% (80/200)."
- **Hipótese:** possível explicação, ainda não testada. "Pode haver falta de confirmação."
- **Interpretação:** leitura do fato à luz de contexto. "Uma perda grande entre agendar e comparecer sugere olhar o pós-agendamento."
- **Conclusão:** só quando há evidência suficiente.
- **Recomendação:** o que fazer, ligada à conclusão ou, se for experimento, declarada como teste.

Linguagem: "os dados mostram", "uma hipótese é", "para confirmar precisaríamos de". Evitar "o problema é" sem prova.

## 3. Árvore de hipóteses por degrau do funil

| Degrau com perda | Hipóteses a testar (cada uma com o dado que a testa) |
| ---------------- | ---------------------------------------------------- |
| Lead → contato | Tempo de primeira resposta (log de horário), horário de chegada x horário de atendimento, leads sem telefone válido, falta de capacidade, número bloqueado/errado, lead de formulário sem intenção |
| Contato → qualificado | Critério de qualificação ausente ou frouxo, origem/segmentação, oferta anunciada ≠ oferta real, formulário permissivo |
| Qualificado → agendamento | Objeção de preço antes de valor, falta de horários, abordagem sem condução para o agendamento, follow-up insuficiente, dificuldade de deslocamento, necessidade de decisão com terceiros |
| Agendamento → comparecimento | Confirmação ausente ou tardia, intervalo longo entre marcar e consulta, falta de lembrete, agendamento "empurrado" sem decisão real, trânsito/clima, lead de origem de baixa intenção, ausência de reconfirmação no dia |
| Comparecimento → venda | Qualidade da avaliação, apresentação de valor/plano, preço e condições, ciclo longo (normal em alto valor), follow-up pós-avaliação, perfil do lead, capacidade de agenda do procedimento |
| Venda → valor | Mix de procedimentos, desconto, ticket por profissional, parcelamento, contagem da venda |

Cada hipótese vira uma linha: **Hipótese · Evidência a favor · Evidência contra · Dado necessário · Responsável pela coleta**.

## 4. Dados conflitantes — protocolo
Quando as fontes não fecham (ex.: vendas > comparecimentos):
1. **Declarar o conflito** logo no início, com os números.
2. **Não escolher** um lado. Ser explícito: "não dá para saber, só com estes números, qual dado está certo".
3. **Recalcular o que cada fonte permite isoladamente** (taxas parciais), rotulando o denominador.
4. **Separar quatro dimensões:** volume (quanto entrou), eficiência (taxas por etapa), qualidade (perfil/origem/desqualificados), valor (ticket, faturamento).
5. **Listar causas possíveis do conflito**, por exemplo: vendas de pacientes que não passaram por avaliação (retorno, indicação, base antiga); vendas por parcela ou por item contadas separadamente; coortes diferentes (agendado antes, vendido depois ou o inverso); comparecimento sem baixa; origem misturada (leads de períodos/canais distintos); duplicidade no CRM; venda contada na assinatura vs. no pagamento.
6. **Pedir o mínimo para destravar**: lista de vendas do período com data da venda, paciente (id), data da avaliação e origem; lista de comparecimentos com ids.
7. **Dizer o que já se pode e o que ainda não se pode concluir**; recomendar só o que independe do conflito (ex.: corrigir a coleta).

## 5. Priorização (matriz simples)
Pontuar 1–3: **Impacto no resultado**, **Evidência**, **Facilidade**. Soma ≥ 7 vai primeiro; dê preferência a quick wins que também geram dado melhor.

## 6. Armadilhas comuns
- Concluir por correlação (mês de campanha nova = mês de piora) sem testar.
- Média escondendo pessoa/origem: sempre abrir por CRC, origem, procedimento antes de falar da média.
- Comparar mês cheio com mês parcial.
- Tratar "agendamentos" do CRM e da agenda como se fossem a mesma contagem.
- Culpar o tráfego, a CRC ou a clínica sem testar.
- Propor mais volume (mais leads) quando o gargalo é conversão, ou o contrário.
- Otimizar etapa que gera pouco volume absoluto.

## 7. Exemplo de saída curta (diagnóstico de funil)
> **Dados:** 1.000 leads, 200 agendamentos, 80 comparecimentos (período e coorte não informados).
> **Fatos:** agendamento 20% (200/1.000); comparecimento s/ leads 8% (80/1.000); show-rate 40% (80/200 se todos já vencidos); no-show 60% nessa base.
> **Atenção principal:** agendamento → comparecimento (maior perda relativa).
> **O que não dá para dizer:** a causa. Hipóteses: confirmação/lembrete, prazo entre marcar e consultar, intenção do lead agendado, agendamentos ainda não vencidos no denominador.
> **Para testar:** data de marcação x data da consulta; % confirmados; desfecho por origem; quantos agendamentos ainda eram futuros.
