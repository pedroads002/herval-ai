# CRM e processos

Aplicável a Kommo, Clint, HubSpot, Pipedrive e similares (e ao CRM/painel próprio do
projeto). Nomes de recurso variam; o raciocínio é o mesmo.

## 1. Desenho de funil — princípios
1. **Poucas etapas, critérios claros.** Cada etapa responde "o que aconteceu para o lead estar aqui?" com um fato verificável, não opinião.
2. **Etapas = estados, não tarefas.** Tarefa vai em atividade; etapa muda quando há evento.
3. **Uma etapa de saída por desfecho** (venda, perdido com motivo, desqualificado).
4. **Evitar etapas "depósito"** (ex.: "Outros", "Em análise") sem prazo ou dono.
5. **Pós-venda e retorno fora do funil de aquisição**, para não contaminar taxas.

### Funil-base sugerido para clínica de estética (ponto de partida, adaptar)
| Etapa | Critério de entrada | Saída/prazo | Dono |
| ----- | ------------------- | ----------- | ---- |
| Novo lead | Entrou por qualquer origem, sem contato | 1ª resposta dentro da meta | CRC/Helô |
| Em contato | Houve resposta do lead | Qualificar em N dias | CRC |
| Qualificado | Atende ao critério escrito | Oferecer horário em 24 h | CRC |
| Agendado | Data marcada na agenda | Confirmar D-1 | CRC |
| Confirmado | Lead confirmou por escrito | Dia da consulta | CRC |
| Compareceu | Baixa de presença | Proposta/decisão | Comercial/profissional |
| Em decisão / Proposta | Avaliação feita, sem fechamento | Follow-up com data | Comercial |
| Venda | Fechamento (definir se entrada paga) | — | Comercial |
| No-show / Reagendamento | Falta ou remarcação | Recontato em 24 h | CRC |
| Perdido | Motivo obrigatório | Reativação futura opcional | — |
| Desqualificado | Motivo obrigatório | — | — |

Observação: no projeto Herval o funil real tem etapas próprias (Em Contato, F1–F7,
Nutrição, Outros Contatos, Reagendamento, Comparecimento, Venda Ganha/Perdida). Antes
de recomendar mudanças, ler a definição vigente em `docs/PROGRESSO.md`. Não mexer na
régua F1–F7 nem nas regras de pausa da Helô por esta skill.

## 2. Regras de passagem
Para cada transição, escrever: **evento de gatilho, quem move (humano/automação),
campo obrigatório, prazo máximo**. Exemplo: "Qualificado → Agendado: horário gravado
na agenda; campos procedimento, profissional e data obrigatórios; CRC move".
Bloqueios úteis: não permitir "Venda" sem valor e procedimento; não permitir "Perdido"
sem motivo.

## 3. Campos, tags e padronização
- **Campos obrigatórios mínimos:** origem (canal/campanha), procedimento de interesse, responsável, data de entrada, próxima ação + data, motivo de perda/desqualificação.
- **Tags**: usar para atributos, não para etapa. Vocabulário fechado e documentado; sem sinônimos.
- **Origem**: UTMs/campanha quando houver; sem origem, a análise de marketing é cega — registrar como falha de processo.
- **Telefone** normalizado (DDI/DDD) para evitar duplicatas.

## 4. Distribuição de leads
Critérios possíveis: rodízio, por horário, por origem, por procedimento, por carga
aberta. Escolher o mais simples que evite viés (ex.: dar os melhores leads sempre à
mesma pessoa). Registrar a regra e auditar a distribuição mensal por CRC x origem.

## 5. Automações — tratar como hipótese até haver evidência
Uma automação "ativa" não prova que roda e que roda certo. Exigir pelo menos um:
- log/execução recente com data e resultado;
- amostra de leads reais afetados (antes/depois);
- contagem esperada x observada de disparos no período;
- teste controlado documentado (com dados de teste identificados como teste).

Checar: gatilho cobre todos os casos? Condição de parada existe (para não repetir
mensagem)? Falha gera alerta? Respeita horários e pausas (lead pediu para não ser
contatado)? Pode conflitar com ação humana (dupla mensagem)? Quem é responsável por
monitorar?

Nunca declarar "a automação resolve" por estar configurada.

## 6. Leads parados — detecção
Definir **SLA por etapa** (ex.: Qualificado sem agendamento > 2 dias; Agendado sem
confirmação a < 24 h; Compareceu sem desfecho > 3 dias; sem próxima ação).
Relatório diário/semanal: lead, etapa, dias parado, responsável, última interação.
Objetivo: fila de ação, não punição.

## 7. Análise de perdas
- Motivo de perda de lista fechada (preço, sem resposta, sem interesse no momento, foi ao concorrente, distância, não qualificado, decisão com terceiros, outro).
- Auditar "outro" e "sem resposta": são onde o problema se esconde.
- Cruzar motivo × etapa × origem × procedimento × CRC.
- Preço como motivo isolado raramente é a causa raiz: investigar se valor foi construído antes do preço.

## 8. Auditoria de processo (roteiro de 60 minutos)
1. Exportar leads do período; checar duplicados e campos vazios (% por campo obrigatório).
2. Reconciliar CRM × agenda × financeiro (contagens de agendamento, comparecimento, venda).
3. Amostrar 20 leads por etapa: a etapa corresponde ao fato?
4. Amostrar 10 automações: log de execução.
5. Medir tempos: 1ª resposta, tempo em etapa.
6. Entregar: lista de não conformidades, severidade, ação, responsável, prazo.

## 9. Migração/implantação de CRM
Mapear campos e etapas antigos→novos; migrar histórico mínimo necessário; treinar com
casos reais; período de dupla checagem de 2 semanas; congelar mudanças de definição
durante a migração para não quebrar comparação histórica.
