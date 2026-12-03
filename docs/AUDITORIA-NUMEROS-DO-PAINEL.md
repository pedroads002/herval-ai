# Auditoria dos números do painel (03/12/2026)

Conferência de Visão Geral, Relatórios, Funil e banco, feita em leitura (nada foi
alterado). Cada indicador foi **recalculado por SQL direto nas tabelas**, com as
mesmas regras do código (dia em Brasília, consulta "já aconteceu"), e comparado com
a lógica da tela. Só a clínica 39 tem dados: 480 leads (432 contam, 48 em Outros
Contatos), 50 consultas (22 Compareceu, 16 Faltou, 11 Agendada, 1 Cancelada), 0 de
18 e 28. **Limite:** não abri as telas no navegador; "bate" quer dizer regra do
código = banco, não leitura do pixel.

## 1. Comprovadamente correto (código = SQL)
- **Leads, fora da conta, agendamentos, comparecimentos, faltas, cancelamentos,
  show-rate, no-show (soma 100%), reagendamento, origem IA/CRC/não informado (soma
  100%), responderam, agendamento sobre qualificados (nunca passa de 100%), funil de
  conversão, motivos de perda, alertas de consulta sem confirmar e sem desfecho**,
  para Hoje, 7 dias, 30 dias, Este mês e Mês passado. Ex. 30 dias: 432 leads, 50
  agendamentos, 22 compareceram, 16 faltaram, show-rate 56%, IA 60% / CRC 36% /
  não informado 4%.
- 30 dias de leads (432) = Este mês (51) + Mês passado (381).
- Janelas e fuso da Visão Geral e dos Relatórios (Brasília) sem deslocamento.
- Dado bruto: 0 telefones duplicados, 0 leads sem clínica, 0 etapas inválidas, 0 lead
  com duas consultas abertas, 0 consulta aberta com data passada, 0 evento de etapa
  órfão, 0 mensagem da IA depois da pausa ou depois de Venda Ganha/Perdida.

## 2. Erros comprovados (bug puro, a corrigir)
| # | Onde | O quê | Evidência |
|---|---|---|---|
| E1 | Funil `dados/funil.ts:143`, `linhaDoFunil.ts` | "Chegaram hoje" calcula o dia em UTC: depois das 21h de Brasília some | mostra 6; o banco tem 29 (e Relatórios mostra 29) |
| E2 | Funil `PainelFunil.tsx:41` | "Este mês" são os últimos 31 dias | 480 leads no Funil; mês calendário tem 53 |
| E3 | Funil `dados/funil.ts:86`, `linhaDoFunil.ts:107` | selo "N remarcações" conta **faltas** | 16 leads com "1 remarcação"; só 2 remarcações existem |
| E4 | Visão Geral `visaoGeral.ts:766-848`, Funil | leituras de leads e agendamentos não excluem as clínicas de teste 18 e 28 | latente: hoje 0 dado de teste |
| E5 | Visão Geral, "Motivos de perda" | total de perdidos conta lead sem motivo, as barras não | latente: hoje 5 = 5 |
| E6 | Visão Geral, "Faturamento" | texto diz que nenhuma tabela guarda venda; existe `vendas` (0 linhas) | `acoes/vendas.ts`, `dados/funil.ts` |
| E7 | Relatórios, tabela do Funil | "Até a data" exclui cancelada e "Desfecho" inclui; sem colunas Faltaram/Cancelados, a linha não fecha | Mês passado: 31, 19, 0 sem baixa, 32 |
| E8 | Visão Geral, card Comparecimentos | "22 de 38 que já aconteceram" mas o no-show usa 39 (com a cancelada) | 58% no card x 56% no indicador |
| E9 | Visão Geral, alerta "Reagendamento sem baixa" | afirma "taxa menor que a realidade" para 3 de 5 que já compareceram | leads 117, 123, 209 |
| E10 | Relatórios/Funil, teto de 1000 leads | em ~5 semanas as telas passam a cortar os mais antigos | 480 hoje, +15 a 20/dia |

## 3. Decisões do dono (duas definições defensáveis; não mexi)
1. **Show-rate da Produção** (por dia da marcação) x **do Funil** (por dia da consulta):
   Hoje 100% x 50%; 7d 50% x 38%; Este mês 100% x 43%. Só em 30 dias coincidem (56%).
   Proposta: a Produção deixa de mostrar show-rate.
2. **Cancelamento**: Produção conta pelo dia da marcação, sem esperar a data; Funil e
   Visão Geral contam só a cancelada cuja data já passou. Proposta: a regra do Funil.
3. **Agendamentos (dia da marcação) x comparecimentos (dia da consulta)** na mesma tela.
   Proposta: nota fixa no card e taxa de comparecimento por coorte.
4. **Período anterior** de Este mês / Mês passado só subtrai dias (31/10 a 30/11);
   "Este mês" compara 2 dias com 31 (leads −87%). Proposta: "do dia 1 até hoje" contra
   o mesmo trecho do mês anterior; selos de variação só com base mínima.
5. **Agendados x taxa de agendamento** (consultas por data da consulta x qualificados
   da safra): Este mês 18 agendados, 21 qualificados, taxa 10%. Proposta: coluna
   "qualificados que agendaram".
6. **Follow** ("safra anterior" = lead de antes do início do período; conta cancelada;
   coluna chamada `vendas`): Hoje 2, 7d 5, 30d 0, mês passado 0.
7. **IA x CRC**: os 18 "CRC" são dedução (`fechado_por_inferido`); a tela não separa.
   Também não se prova que os 30 "IA" foram só da Helô (508, 516 e 533 foram fechados
   pela CRC). Proposta: mostrar "N deduzidos" e confirmar a regra do ADM.
8. **Fila de Atendimento**: o primeiro contato é, em 308 de 427 casos, movido pela
   própria Helô; a mediana de ~12 min mede a automação. Contar só contato humano?
9. **Taxa de reagendamento**: só vê consulta nova após falta/cancelamento; remarcar a
   mesma linha (nosso fluxo novo) não entra (`agendamento_remarcacoes` está vazia).
10. **Canal de fechamento**: 50 de 50 são "WhatsApp"; se for preenchimento padrão, o
    indicador não mede nada.

## 4. Dados a corrigir (decisão humana)
- **13 leads com etapa sem lastro na consulta:** Comparecimento sem consulta
  Compareceu (69, 184, 186, 204, 332, 334); Reagendamento sem falta/cancelamento
  (103, 341, 117, 123, 209); Outros Contatos com consulta (311). 7 deles não têm
  consulta nenhuma (103, 184, 186, 204, 332, 334, 341). Funil mostra Comparecimento 25;
  as consultas provam 22.
- **Fuso (UTC x Brasília):** 69 de 480 leads (14%) são criados entre 21h e 24h; 1 cai
  em outro mês. As telas de Relatórios e Visão Geral convertem certo; o Funil não (E1).
- **73 eventos de etapa "Correção manual"** (58 em 14/11) distorcem tempo de primeiro
  contato e criam pico falso de "Em Contato".
- **Consulta 51** (10/12): lembretes de 24h e 2h marcados como enviados em 24/11
  (remarcada sem zerar). Receberia nenhum lembrete.
- **31 de 50 consultas sem profissional** (todas da Helô, exceto 1).
- **Consultas 41 e 67 registradas depois do fato** (marcadas depois da data).
- **8 `aviso_agendamento_enviado_em` de carga em lote** (18/11), sem envio real:
  não usar como prova de envio.
- **43 leads aguardando resposta** (24 há mais de 1 dia, 44 parados há mais de 3 dias):
  operação, afeta tempo de resposta.
- **Outros:** 336 saudações fixas contam como "primeira fala da IA" (infla
  "responderam"); 2 leads com salto no histórico (78, 126); consulta 21 fora do
  expediente; consultas 46 e 61 sem evento no Google.

## 5. Não dá para conferir
- Tela renderizada (formatação, totais), login de cliente (RLS), autoria real IA x CRC
  (o banco só guarda o rótulo; execuções do n8n anteriores a 27/11 foram apagadas),
  se `canal_fechamento` é fato ou padrão, vendas (tabela vazia), remarcações
  anteriores a 03/12, se o evento do Google existe de verdade.

## 6. Ordem proposta
1. Corrigir E1 a E10 (código, sem decisão de negócio).
2. Dono decide os itens 1 a 10 da seção 3; implemento e escrevo cada definição na tela.
3. Corrigir dados da seção 4 (com a lista de ids acima).
4. Depois do merge: recriar o gatilho `trg_exigir_fechado_por` e reconferir tudo na tela.
