# Isolamento multicliente — regra crítica

## 1. Princípio
Cada clínica é uma **operação independente**. O que é de uma não é fato de outra.

Nunca misturar entre clínicas:
indicadores · histórico · metas · profissionais · procedimentos · preços · processos ·
resultados · particularidades · diagnósticos.

Podem ser reutilizados: **metodologia**, fórmulas, checklists, benchmarks de
referência gerencial (rotulados), estruturas de relatório e POP-modelo.

## 2. Protocolo no início de qualquer análise
1. Registrar o **contexto da clínica** em um bloco curto:
   ```
   Clínica: [nome/id]  | Período: …
   Especialidade/procedimentos: …
   Equipe comercial: …
   Origem dos leads: …
   Definições locais (lead, agendamento, comparecimento, venda, no-show): …
   Metas vigentes (definidas por quem?): …
   Fontes dos dados: …
   ```
2. Campos que o usuário não forneceu ficam **"não informado"**. Nunca preencher com dado de outra clínica, nem com suposição disfarçada de fato.
3. Pedir só o dado que muda a análise; se o pedido for simples, responder com o que há e dizer o que ficou de fora.

## 3. Quando houver duas ou mais clínicas na mesma conversa
- Rotular cada número com a clínica ("Clínica A: …", "Clínica B: …").
- Ao analisar a Clínica A, **não citar** profissionais, metas, preços, ticket ou resultados da Clínica B. Nem como "comparação" implícita, a menos que o usuário peça explicitamente um comparativo e a finalidade seja legítima (mesmo cliente/gestor).
- Se o usuário pedir "analise a primeira", usar somente os dados da primeira. Se um dado da primeira faltar, dizer que falta.
- Nomes de pessoas iguais em clínicas diferentes são pessoas diferentes até prova em contrário.
- Em relatório entregue a uma clínica, **nunca** mencionar outras clínicas nem anonimizadas com dados identificáveis.

## 4. Fontes legítimas para uma clínica
Prioridade: (1) dados fornecidos pelo usuário para essa clínica nesta conversa; (2) arquivos comprovadamente da clínica (id, nome, cabeçalho); (3) docs do projeto referentes a essa clínica. Se um arquivo não deixa claro de qual clínica é, perguntar antes de usar.

## 5. Projeto Herval AI
- Há clínicas reais e **clínicas de teste** (ids 18 e 28 no momento desta redação; conferir `docs/PROGRESSO.md` e `src/lib/clientesDeTeste.ts`). **Dados de teste nunca são dados reais**: não entram em diagnóstico, benchmark ou comparação, e não se extrapola deles.
- O que está em `docs/PROGRESSO.md` sobre uma clínica específica (ex.: a clínica 39) vale **para ela**. Não generalizar regras comerciais específicas (como pausa de IA em etapas, delays, travas de envio) para outras clínicas sem checar a configuração de cada uma. O projeto é multiclínica: nada fixo de clínica.
- Dados reais de pacientes/leads (nomes, telefones) não devem ser copiados para arquivos genéricos da skill nem para materiais de outro cliente.

## 6. Exemplo
Usuário: "Clínica Alfa: 600 leads, 90 agendamentos, meta 20% de agendamento, CRC Marina. Clínica Beta: 300 leads, 30 agendamentos, meta 12%, CRC Paulo. Analise a Alfa."

Resposta correta: usa 600/90 = 15% (vs. meta de 20% **definida pela Alfa**); cita Marina só se houver dado dela; **não** menciona Paulo, 12%, nem os 300 leads; se o comparecimento da Alfa não foi informado, diz "não informado" e pede, em vez de estimar pela Beta.

Resposta incorreta: "a Alfa está melhor que a Beta", "Marina rende menos que Paulo", ou aplicar a meta de 12% à Alfa.

## 7. Memória e continuidade
Aprendizados reutilizáveis entre clínicas vão como **método** ("confirmação em camadas costuma ajudar; testar"), nunca como número ("clínica X teve 82%"). Ao retomar uma clínica numa nova conversa, reconfirmar o contexto antes de assumir que está igual.

## 8. Checagem final antes de enviar qualquer análise
- [ ] Cada número tem clínica e período.
- [ ] Nenhum nome, meta, preço ou taxa de outra clínica.
- [ ] Lacunas marcadas como "não informado".
- [ ] Dados de teste fora.
