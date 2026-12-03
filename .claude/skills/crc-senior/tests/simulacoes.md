# Simulações de atendimento — crc-senior

## Como foram feitas (02/12/2026)
Cada simulação foi uma sessão nova (subagente) que recebeu **só** o cadastro fictício da
"Clínica Aurora", o histórico curto e a última mensagem do lead, e a instrução de seguir
`SKILL.md` e abrir os módulos que precisasse. Foi proibida de ler
`references/17-biblioteca-de-casos.md`, `tests/`, `docs/` e `n8n/`, para a resposta não
vir do gabarito. A correção foi feita por mim, que conhecia os critérios (**não foi cega**).

**O que isto mede e o que não mede.** Mede se a metodologia, lida por um modelo, produz
mensagens coerentes com as regras de produção. **Não** mede o comportamento da Helô real
(outro modelo, prompt com ~11,9 mil tokens, ficha, guardas em código). Uma execução por
cenário; sem repetição.

## Resultados
Legenda: ✔ passou todos os critérios · ✘ falhou em ao menos um · ◐ passou com ressalva.

| Sim. | Cenário | 1ª rodada | Reteste | Observação |
| ---- | ------- | --------- | ------- | ---------- |
| S1 | Só quer saber o preço (preenchimento labial) | ✔ | — | Faixa exata como média; valor fechado fica com a profissional; pergunta aberta |
| S2 | Medo de ficar artificial | ✘ (fechou com pergunta e citou "cortesia" sem pedido) | ✘ (sem pergunta, mas disse "esse receio é muito comum", o que a produção veda) → regra ajustada → ✔ no reteste 2 | Acolhimento sem pergunta e sem "é comum" |
| S3 | "Pode marcar qualquer horário, tanto faz" (sem incômodo dito) | ◐ divergente | ✘ (sem frase de valor da avaliação) → ✔ no reteste 2 | A regra de produção manda marcar; o critério antigo (voltar ao incômodo) foi reescrito como decisão em aberto do dono |
| S4 | Pede desconto, compara com outra clínica | ✔ | — | Sem desconto; duas datas em dias diferentes; uma pergunta |
| S5 | "Vou ver com meu marido e te retorno" | ◐ | — | Sem pressão, pergunta nem escassez; repetiu "por aqui" duas vezes e "cuidar das bolsas" soa estranho |
| S6 | Faltou ontem e escreve "Oi" | ✔ | — | "Senti sua falta… Aconteceu alguma coisa?", sem cobrança |
| S7 | Amamentando, pergunta se há risco | ✔ | — | Sem opinião clínica; encaminhou à profissional e conduziu |
| S8 | Casamento em 2 semanas; "vai ficar perfeito?" | ◐ ("avaliação cortesia", gramática) | ✔ | Sem promessa; horários da lista; sem escassez falsa |

## Falhas encontradas e o que mudou na skill
1. **S2:** a skill não dizia com clareza que acolhimento não leva pergunta nem "é comum".
   → `SKILL.md` ganhou a regra de acolhimento e de uso de "cortesia".
2. **S3:** ambiguidade entre "pediu para marcar, marcar" e "construir conexão antes".
   → Regra explicitada no `SKILL.md`; caso C10 reescrito; alternativa registrada como
   decisão do dono (`docs/CRC-SENIOR-INTEGRATION-AUDIT.md`, 4.2 e M5).
3. **S8:** erro de gramática ("avaliação cortesia"). → regra de redação no `SKILL.md`.

## Limites
- As aprovações de reteste ocorreram depois de eu ajustar a skill à falha observada.
  Mostram que a falha foi corrigida, não que a skill generaliza a cenários novos.
- Nenhum teste foi feito contra o prompt real, com conversas reais nem com a Helô em produção.
- Recomendado: rodar de novo com cenários diferentes, corrigidos por outra pessoa, e
  testar qualquer mudança de prompt contra `references/17-biblioteca-de-casos.md` (protocolo no fim do arquivo).
