-- 10/12/2026 — Dr. Geronimo (clínica 39, por enquanto): Helô passa a fazer só a
-- pré-qualificação (acolhimento, conexão, investigação, construção de valor,
-- qualificação financeira) e transferir para uma especialista humana, em vez de
-- conduzir sozinha até o agendamento. Pedido explícito do dono do projeto.
--
-- Flag isolada por clínica: nenhuma outra clínica é afetada (default false).
alter table public.clinicas
  add column if not exists transferencia_para_especialista boolean not null default false;

update public.clinicas
  set transferencia_para_especialista = true
  where id = 39;

-- O restante da mudança vive no n8n, não no banco:
--
-- 1. Workflow "Helô - base" (gDP9Cy9pPeRGaRS5):
--    - Nó "Contexto e Travas": passou a expor `transferencia_para_especialista`
--      e `clinica_whatsapp` (c.whatsapp) no SELECT, lendo o campo acima.
--    - Prompt do "Supervisor1": novo bloco "Modo de atendimento desta clínica:
--      pré-qualificação e transferência para especialista", condicionado a
--      `transferencia_para_especialista`. Define o gatilho (necessidade
--      identificada E/OU reação a valor comunicada — qualquer um dos dois já
--      dispara), que a regra vence "Contorno de objeções"/"Objeção de preço"
--      quando em vigor, que fora do horário de atendimento/feriado/fim de
--      semana a Helô segue 100% como antes, e que a especialista é sempre
--      citada sem nome ("a especialista"/"a nossa especialista").
--    - Nó novo "especialista_agent" (toolWorkflow), ligado ao Supervisor1 como
--      ai_tool, no mesmo padrão de calendar_agent2/fotos_agent/nome_agent:
--      chama o sub-workflow abaixo com os 8 campos do resumo estruturado.
--
-- 2. Sub-workflow novo "Helô - Transferir para especialista" (mvhAtVMGhY8xh8Ow):
--    recebe lead_id + os campos do resumo; pausa a Helô para o lead
--    (leads.atendimento_ia = 'pause', mesmo mecanismo do botão "Pausar a Helô"
--    do painel — só cala a resposta conversacional, lembretes/confirmação de
--    agendamento/follow-up/movimentação de etapa continuam) e avisa a
--    especialista por WhatsApp (instância "helo-base", número fixo
--    5511919638782 — o mesmo já usado por "Helô - Aviso de agendamento" e
--    "Helô - Aviso de remarcação" para a clínica 39) com o resumo.
--
-- Testado com mcp__n8n__test_workflow (lead de teste descartável na clínica 39,
-- apagado depois; nó de envio da especialista desligado durante o teste para
-- não mandar WhatsApp real) simulando os dois gatilhos — necessidade
-- identificada e reação a valor — antes de publicar. Confirmado: Supervisor1
-- chama a ferramenta nos dois casos, preenche os campos corretamente (deixando
-- em branco o que não apareceu), manda à pessoa uma única mensagem de
-- transferência sem nome de ninguém, e o sub-workflow pausa o lead de verdade
-- no banco. A reativação (quando a especialista terminar) continua manual, pelo
-- mesmo toggle "Helô ativa"/"Helô pausada" do painel — nada novo construído aí.
