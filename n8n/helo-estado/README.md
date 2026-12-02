# Helô · ficha de estado e agenda como passo fixo

Código dos nós que foram **acrescentados ao workflow `Helô - base`** do n8n em
01/12/2026, mais a mudança no sub-workflow `Helô - Agenda (Google Calendar)`.
O n8n é a fonte da verdade; estes arquivos são o registro versionado e o que
os testes exercitam. Se mudar um nó no n8n, atualize o arquivo aqui.

## O fluxo

```
Mensagem Completa
  → Ler estado da conversa        (helo_estado + consulta ativa do lead)
  → Consultar agenda (passo fixo) (Google Agenda, em TODA mensagem)
  → Montar situação e detectar escolha
  → Escolheu horário oferecido?
       sim → Agendar direto → Resultado → Gravar estado → (texto? → Conferir endereço)
             (o lead escolheu um horário que já tinha sido oferecido: a criação
              não passa pela IA; o sub-workflow confere conflito, cria no Google,
              grava no banco, move para Agendamento e só então manda o template)
       não → Supervisor1 (a IA, agora com a ficha e a lista de horários livres)
              → Guarda de horários e ficha → Conferir endereço
                                           → Gravar ficha da conversa
```

Qualquer nó novo que falhar segue pelo caminho normal (`onError` = continuar):
o pior caso é a Helô responder sem a ficha, nunca ficar muda.

## Arquivos

| Arquivo | Nó no n8n |
| ------- | --------- |
| `agenda-resposta-para-a-ia.js` | `Resposta para a IA` (sub-workflow de agenda): acrescenta `horarios_livres` |
| `ler-estado.sql` | `Ler estado da conversa` (inclui `ultimas_ia`, as 4 últimas respostas da Helô, e `memoria`, as entradas aprovadas de `helo_memoria`) |
| `montar-situacao-e-detectar-escolha.js` | `Montar situação e detectar escolha` |
| `resultado-do-agendamento.js` | `Resultado do agendamento` |
| `gravar-estado-apos-agendar.sql` | `Gravar estado após agendar` |
| `anotar-falha-do-agendamento.js` | `Anotar falha do agendamento` |
| `texto-do-agendamento-para-envio.js` | `Texto do agendamento para envio` |
| `guarda-de-horarios-e-ficha.js` | `Guarda de horários e ficha` (também barra repetição) |
| `gravar-ficha.sql` | `Gravar ficha da conversa` (e abre a tarefa quando uma repetição é barrada) |

Tabelas: `supabase/helo-estado.sql` (ficha do lead) e `supabase/helo-memoria.sql` (conhecimento aprovado, por clínica e global).

## Testes

Rodam fora do n8n, com `luxon` (o mesmo que o n8n usa nos nós Code):

```bash
# luxon fica numa pasta temporária, fora do package.json do projeto
mkdir -p /tmp/luxon-testes && (cd /tmp/luxon-testes && npm i luxon)
cd n8n/helo-estado/testes
for t in test_slots test_n3 test_n6 test_n12; do NODE_PATH=/tmp/luxon-testes/node_modules node $t.js | tail -1; done
```

## Reverter

No n8n, histórico do `Helô - base`: versão `3d66b310-fd4c-4d07-b59a-f06b6017fcc8` (antes da guarda anti-repetição e da revisão gramatical), `bc75664a-1f07-43a4-9527-e4ce8829f93d`
(prompt corrigido, sem a ficha) ou `7703ae1a-4114-438b-8ddb-dc0241f6e5e7` (original).
