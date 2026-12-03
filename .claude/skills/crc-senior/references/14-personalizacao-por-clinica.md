# 14 — Personalização por clínica e profissional

## Princípio
A **metodologia** é compartilhada; o **conteúdo comercial** de cada clínica é isolado.
Cada cliente tem seus próprios profissionais, procedimentos, valores, condições,
endereços, scripts, provas sociais, tom e regras. Nada atravessa de uma para outra.

## O que pertence a cada clínica
| Dado | Onde vive (hoje) | Observação |
| ---- | ---------------- | ---------- |
| Nome, endereço, horário | cadastro da clínica | Endereço copiado inteiro, sem cortar |
| Profissional (nome, gênero, título) | cadastro (`Perfil da clínica` monta "o Dr. X" / "a Dra. Y", "ele/ela") | Nada de nome fixo no prompt |
| Procedimentos e faixas | `especialidades` / `clinica_especialidades` | Duração e faixa por clínica; ativa × pausada |
| Política de valores e avaliação | cadastro (política, "pode informar valor", cortesia, valor cobrado) | Define o que a Helô pode dizer |
| História, diferenciais, dores, público | cadastro | Base da conexão e do valor |
| Parcelamento, pagamento, convênios | cadastro | "(não cadastrado)" = desconhecido |
| Objeções e respostas | cadastro por clínica | Cada clínica tem as suas |
| Templates e régua | `templates`, `follow_up_mensagens` por clínica | Textos próprios |
| Memória | `helo_memoria` (clínica ou global) | Global sem nome de clínica nem de paciente |
| Provas sociais | por clínica, autorizadas | Nunca reutilizar entre clínicas |

## Regras de isolamento
1. Valor, procedimento, profissional, endereço, script e condição de outra clínica
   **nunca** entram em uma conversa ou análise.
2. Exemplo de uma clínica não vira regra de outra. Aprendizado sobe como **método**
   ("confirmar em camadas ajuda"), nunca como número ou frase da clínica X.
3. Antes de aplicar uma regra comercial (pausa, delay, trava) a outra clínica,
   **conferir a configuração dela**. Etapas sem envio e atrasos da clínica 39 não são
   automaticamente das demais.
4. Duas clínicas na mesma análise: rotular tudo; ao analisar uma, não citar a outra.
5. Clientes de teste (18 e 28) não são dado real nem fonte de benchmark.
6. Dados pessoais de pacientes não entram em arquivos genéricos da skill nem em outra clínica.

## Lacunas: o que fazer
- Campo vazio = "(não cadastrado)" = **a Helô não sabe**. Não tratar como "não existe"
  (ex.: não dizer que a clínica não aceita convênio só porque o campo está vazio).
- Contornar com naturalidade; **nunca inventar**; sinalizar à equipe.
- Para o time: listar a lacuna e pedir validação à clínica (quem aprova, com data).

## Ficha mínima por clínica (checklist de onboarding comercial)
- [ ] Profissional(is), título, gênero (para tratamento) e foto/prova autorizada
- [ ] Procedimentos ativos, duração e faixa de valor (ou "sem faixa")
- [ ] Política de valor da consulta e das faixas (pode informar? só se perguntarem?)
- [ ] Avaliação: cobrada, cortesia, valor, abate no procedimento
- [ ] Endereço completo, horário, como chegar
- [ ] História e diferenciais (documentados)
- [ ] Dores mais comuns do público e objeções com as respostas aprovadas
- [ ] Parcelamento, formas de pagamento, convênios
- [ ] Informações a evitar
- [ ] Objetivo de atendimento (agendar × encaminhar a humano) e tom
- [ ] Templates e régua: textos e intervalos aprovados

## Pontos ainda fixos de clínica no projeto (registrados em `docs/PROGRESSO.md`)
- O sub-workflow `Helô - Agenda` tem `clinicaId === 39` (cor, título e descrição do evento).
- `especialidades.ativa` é global (pausar um procedimento pausa para todas as clínicas).
- Textos de templates e régua da clínica 39 citam o profissional e o endereço dela: é
  conteúdo da clínica, mas **não deve ser copiado** para outra.
Qualquer clínica nova exige checar esses pontos antes de entrar em atendimento.

## Erros comuns
- Reaproveitar a resposta de objeção de outra clínica.
- Usar a faixa de uma clínica para estimar outra.
- Copiar endereço ou nome do profissional de template antigo.
