# Progresso do projeto

Documento vivo. **Quem terminar uma tarefa atualiza este arquivo no mesmo
commit** (regra registrada em `CLAUDE.md`). Ordem: estado atual → pendências →
diário (mais recente primeiro).

_Última atualização: 2026-12-03 (correção dos 10 erros de código da auditoria; antes: laudo da auditoria dos números)
histórico do git e dos docs; a tabela de pendências do n8n **não foi
reconferida ao vivo**, veja a seção 2)._

---

## 1. Estado atual

- **Branch de trabalho:** `claude/great-dijkstra-fy7mch`, em dia com `main`.
  Último PR mesclado: [#89](https://github.com/pedroads002/herval-ai/pull/89)
  (esconder clientes de teste). Fluxo: branch `feat/…` ou `fix/…` → PR → `main`.
- **Nada em andamento** no repositório. Sem TODO/FIXME no código.
- **Painel:** em produção na Vercel, com login real (Supabase), isolamento por
  clínica (RLS) e as telas listadas no `README.md`.
- **Foco das últimas semanas (nov/2026):** coerência das métricas do painel e a
  seção Pacientes. Regras de contagem hoje vigentes:
  - **Outros Contatos** não conta como lead qualificado nem entra nas bases de
    Recebidos, Atendimento e Pacientes (voltaram a aparecer na *lista* do
    Atendimento e de Pacientes, mas fora das contas). "Qualificado" começa em F1.
  - **Comparecimento** é medido pela **data da consulta**, na Visão Geral e nos
    Relatórios.
  - **No-show = falta + cancelamento**, calculado por complemento do show-rate,
    com a mesma base; consulta sem baixa fica fora das taxas e gera alerta.
  - **Fila de Atendimento:** tempo de resposta vai da chegada até o **primeiro
    contato** (também detectado pela etapa); primeira faixa de espera = 10 min.
  - Visão Geral e Relatórios usam a **mesma lista de períodos**.
  - **Clientes de teste** (ids 18 e 28) ficam fora do painel
    (`src/lib/clientesDeTeste.ts`).

## 2. Pendências

### Cérebro da IA / n8n (origem: `docs/cerebro-ia-queries-e-prompt.md`)

Estado conforme os docs de set–out/2026. **Confirmar no n8n, na Vercel e no
Supabase antes de agir**, pois podem já ter sido resolvidas fora do repositório.

| # | Pendência | Detalhe | Onde |
| - | --------- | ------- | ---- |
| 0 | **Validar a Helô com lead real** | Olhar as primeiras execuções do `Helô - base` e do `Helô - Agenda`: erro em algum nó novo? a lista de horários livres veio? o lead que escolheu foi agendado sem pergunta extra? Se algo quebrar: reverter para a versão `bc75664a…`. | n8n |
| 0b | **Leads que ficaram no meio** | 551 Maria (confirmou quinta 03/12 16h, nada gravado, Helô repetiu a confirmação 3 vezes), 425 Cristiane (confirmou terça 01/12 9h30, nada gravado, pediu o endereço e não recebeu, lead em Nutrição), 533 Rita (avisou na manhã de 01/12 que não iria; Helô respondeu "não localizei consulta" e o lembrete de 2 h saiu mesmo assim; a equipe a moveu para Reagendamento), 493 Otoniel (a equipe propôs quarta, ele aceitou em 01/12 e ninguém respondeu; IA pausada). Quem fala é a Sandra/CRC. | CRC |
| 0c | Lembrete e "não localizei consulta" no mesmo dia | Rita (533): a consulta era hoje às 15h30 e a Helô disse que não havia consulta futura, e o lembrete de 2 h saiu depois de ela avisar que não viria. Vale conferir se a consulta do dia entra na busca de "consulta futura" e se o lembrete respeita o aviso de ausência. Não investigado. | n8n |
| 0d | Lead de pós-operatório parado numa etapa do funil | Márcio (531) recebeu o F2 em 01/12 porque estava em F2 sem ter agendamento no banco. A régua está certa (só Em Contato → F7 → Nutrição); o problema é o lead estar na etapa errada. Conferir com o CRC, não mexer na régua. | CRC |
| 1 | **Envio manual do CRC** (workflow já aparece **ativo** no n8n em 01/12; conferir só credencial e variáveis) | Criar a credencial Header Auth `Painel Helô - envio manual` no n8n (o nó já a referencia, vazia); preencher `N8N_ENVIO_URL` e `N8N_ENVIO_TOKEN` no `.env.local` **e na Vercel**; ativar o workflow `Helô - Envio manual do CRC`. Sem isso a tela avisa "envio não configurado". | §13 |
| 2 | **Áudio e imagem sem credencial OpenAI** | `OpenAI5` (transcrição) e `OpenAI` (descrição de imagem) sem credencial. O texto foi salvo trocando `Split de mensagens1` para Anthropic, mas a Anthropic não transcreve áudio. | §15 |
| 3 | **Campo do CTWA** (clique em anúncio) | Pendente de um payload real de um clique em anúncio. | docs |
| 4 | **Testes do workflow nunca rodaram** | Os sete testes (§12) não rodaram: o `test_workflow` do n8n fixa todo nó com credencial. `Claude outputs/payloads_teste_whatsapp_helo.json` tem os payloads. | §12 |
| 5 | **Janela do buffer de rajada de 1 s** | Anotada como "provavelmente curta demais". | §11 |
| 6 | **Primeira abordagem: medir em 10/12** | Rodar a consulta de taxa de resposta (clínica 39, leads criados a partir de 02/12 às 16:38 × 52% da linha de base) e ler ~5 conversas. Decisões do dono, sem pressa: manter ou ajustar o texto fixo do `Montar mensagem de abertura` (sem apresentação e sem pergunta de nome); validar com o Dr. Geronimo ou a CRC se "poucas vagas" é verdade na agenda real; confirmar por que 579 e 580 receberam a saudação tendo mensagem. | n8n / dono |
| 7 | **Atendimento 508: erros de condução e fechamento** | Credencial do Google conectada (dono, 02/12) e alerta de falha criado; falta confirmar o alerta no próximo erro real e entender por que a credencial falhou 96 vezes (hipótese: token de 7 dias). Prompt: só se necessário. Decidir se os 9 casos T508 viram ajuste de prompt, guarda anti-repetição das 3 últimas e rótulo de agendamento assumido pela CRC. Responder o lead 508 (CRC). Ver `docs/AUDITORIA-ATENDIMENTO-508.md`. | n8n / prompt / CRC |
| 8 | **Remarcação pelo painel: acompanhar o primeiro caso real** | A Helô sincroniza sozinha (workflow `4OMVJA7NRVzGIs7o`) e o aviso vai ao número de atendimento e ao admin. Falta ver a primeira remarcação real chegar ao Google e ao lead. Duas consultas abertas ainda sem `google_event_id` (ver entrada de 03/12): 46 (lead Maria, 10/12 09:30) e 61 (Janete da Silva Couto, 08/12 09:30, evento da clínica às 09:00). A agenda está ocupada nesses horários; decisão humana, não criar evento. | n8n / painel |

### Painel e dívida técnica

| Pendência | Detalhe |
| --------- | ------- |
| **Menu lateral estoura no celular?** | `docs/entrega-area-de-atendimento.md` diz que a barra era `fixed w-56` sem recolher. O commit `899de30` (04/11) fez "menu lateral em gaveta" no celular, então **provavelmente já foi resolvido** — conferir e remover da lista. |
| `preview_start` pelo nome da configuração | Segue quebrado, sem relação com o código (os testes sobem o servidor pelo terminal). |
| `src/data/` | Nasceu como dados fixos do protótipo. Muitos componentes ainda importam de lá; falta conferir o que é só tipo/catálogo (ok) e o que é dado de exemplo ainda exibido (a migrar para `src/lib/dados/`). |
| Migrations manuais | `supabase/*.sql` são rodadas à mão no SQL Editor; não há registro de quais já foram aplicadas em produção. Considerar um índice aqui. |
| Testes | As 175 invariantes da Área de Atendimento foram rodadas na época, mas **não há suíte de testes no `package.json`** (só `lint`). |

## 3. Diário de entregas (mais recente primeiro)

Datas = commit no git. PRs a partir do #78 citados quando conhecidos.

### Dezembro/2026
- **03/12** — **Os 10 erros de código da auditoria (E1 a E10) corrigidos** (laudo: `docs/AUDITORIA-NUMEROS-DO-PAINEL.md`). E1: `diasDesde` do Funil passou a usar o dia de Brasília (antes UTC: "Chegaram hoje" dava 6 em vez de 29 após as 21h); testado com o instante 02/12 22:28 BRT. E2: "Este mês" do Funil é o mês calendário em Brasília (antes, últimos 31 dias). E3: o selo "remarcações" do Funil conta consulta marcada depois de falta ou cancelamento (`contarRemarcacoesPorLead`, mesma regra de Relatórios e Visão Geral); antes contava faltas. E4: Visão Geral e Funil excluem as clínicas de teste 18 e 28 (o lead sem clínica continua no Funil). E5: "Motivos de perda" ganhou a linha "Sem motivo registrado", e a soma das barras fecha com o total. E6: o card Faturamento passou a ler a tabela `vendas` (valor por data da venda, período e variação) em vez de dizer que não existe fonte; mostra "—" quando não há venda lançada. E7: a tabela do Funil (Relatórios) ganhou as colunas Faltaram e Cancelados, e Compareceram + Faltaram + Cancelados = Desfecho. E8: o card Comparecimentos diz "de N consultas com desfecho registrado" (a mesma base do no-show) e avisa quantas aguardam baixa. E9: o alerta "Reagendamento sem baixa" separa quantos já compareceram, quantos não têm consulta e quantos têm consulta aberta, e a ação orienta marcar a falta ou corrigir a etapa. E10: leitura em páginas (`src/lib/supabase/lerEmPaginas.ts`, teto de segurança de 50 mil linhas) para leads e consultas na Visão Geral, nos Relatórios e no Funil, com aviso só se o teto de segurança for atingido. `tsc` limpo; ESLint sem erro novo. **Não conferido no navegador e só vale depois do merge na `main`.** As 10 definições que dependem do dono (seção 3 do laudo) e os dados da seção 4 seguem pendentes.
- **03/12** — **Auditoria completa dos números do painel (laudo em `docs/AUDITORIA-NUMEROS-DO-PAINEL.md`).** Pedido do dono: conferir tudo, no painel, no funil, nas conversas e no banco. Três frentes só de leitura (Visão Geral, Relatórios e Funil, integridade do banco), recalculando por SQL. **Resultado:** as contas aritméticas batem com o banco; o dado bruto está limpo (0 duplicatas, 0 órfãos, 0 estados impossíveis). Os desencontros vêm de **10 erros de código** (E1 a E10: Funil usa dia UTC e mostra 6 em vez de 29 "chegaram hoje" após as 21h; "Este mês" do Funil são 31 dias; selo "remarcações" do Funil conta faltas; clínicas de teste sem filtro; textos que não descrevem a conta), de **10 definições em conflito entre telas** que dependem do dono (show-rate e cancelamento da Produção x Funil, base agendamento x comparecimento, período anterior de mês, taxa de agendamento, Follow, IA x CRC deduzido, Fila medindo a Helô, canal 100% WhatsApp) e de **dados a corrigir** (13 leads com etapa sem consulta, 73 eventos de "Correção manual", consulta 51 com lembretes marcados, fuso em 14% dos leads). **Nada foi corrigido ainda.** Próximo: corrigir E1 a E10, o dono decidir as 10 definições, corrigir os dados, e reconferir na tela depois do merge.
- **03/12** — **IA × CRC: correção da conta e dos antigos.** O dono apontou que "100% IA" era métrica mentirosa (eu havia tirado os 20 "não informado" da base). **Agora** Visão Geral e Relatórios mostram **IA, CRC e não informado sobre o total, somando 100%** (ex.: "60% IA · x% CRC · y% (n) não informado"). **Antigos:** dos 20 sem registro, **18 tinham um humano como último remetente antes da marcação** (1 a IA, 1 sem mensagem): viraram **CRC com `fechado_por_inferido = true`** (migration `fechado_por_inferido_pelo_atendimento`), para dar para separar dedução de registro; os 2 restantes seguem "não informado". **Achados de coerência ainda NÃO corrigidos (decisão do dono):** (a) a **Produção** (Relatórios) conta cancelamento pelo dia em que a consulta foi **marcada** e sem esperar a data, enquanto Funil, Visão Geral e Resumo contam só cancelada cuja data já passou (decisão de 24/11): o no-show da tabela Produção pode não bater com o do resumo; (b) numa mesma tela, **agendamentos** contam pelo dia em que foram marcados e **comparecimento/falta/no-show** pelo dia da consulta, então "agendamentos" e "compareceram" não fecham entre si. Falta o dono dizer quais números ele viu desencontrados para conferir um a um.
- **03/12** — **Marcação IA × CRC do agendamento (URGENTE).** **Causa:** `agendamentos.fechado_por` era `not null default 'CRC'`; a Helô grava `IA` de propósito (nó `Gravar agendamento`), mas o painel nunca gravava nada, então toda consulta marcada por gente, inclusive da equipe Herval, virava `CRC` pelo default. O "CRC" antigo não provava nada. **Regra (dono):** acesso ADM conta como IA; no campo de agendar do chat (Atendimento) o ADM escolhe **IA ou CRC, obrigatório** (sem escolher, o botão Agendar fica travado e o servidor recusa); acesso de cliente **não vê** a escolha e grava CRC; nulo = **"não informado"**. **Feito:** (1) migration `fechado_por_do_agendamento` (`supabase/fechado-por-do-agendamento.sql`): tirou o default e o `not null`, e criou o gatilho `trg_exigir_fechado_por` (o painel logado nunca grava sem isso; o n8n continua livre). **Regra de corte:** os 20 `CRC` criados antes de 03/12 01:10 UTC viraram **nulo (não informado)**, porque vieram do default; os 30 `IA` ficaram (só a Helô os gravava, de forma explícita). (2) `marcarConsulta` (`src/lib/acoes/agenda.ts`) decide no servidor: cliente = CRC; ADM = o que escolheu no chat, ou IA nas outras telas (ex.: Agenda). Remarcar **não troca** quem fechou (só preenche se estava "não informado" e o ADM escolheu). (3) Relatórios e Visão Geral: antes "CRC" era o resto (`total − IA`); agora contam só IA e CRC registrados, o percentual tem base própria e aparece "N não informado, fora da conta". (4) `Helô - Aviso de remarcação`: "Remarcado por" passou a vir da origem da última remarcação (Helô ou equipe), não de quem fechou a consulta; republicado. `tsc` limpo; **não conferido no navegador**. **Pendente do deploy:** o código novo só vale depois do merge na `main` (a Vercel publica de lá). Até lá o site ainda mostra o número antigo (o código velho lê nulo como CRC). Por isso o gatilho `trg_exigir_fechado_por` foi **removido temporariamente** (o painel antigo grava sem `fechado_por` e seria recusado); **recriar depois do merge** com o bloco do fim de `supabase/fechado-por-do-agendamento.sql`. **Atenção:** o IA × CRC antigo some da conta (20 de 50 consultas viram "não informado"); os números novos só ficam confiáveis daqui para frente.
- **03/12** — **A Helô passa a anotar o que acertou e o que errou (memória, "ela não aprende sozinha").** Função `helo_memoria_coletar()` (migration `helo_memoria_sugestoes_automaticas`, `supabase/helo-memoria-sugestoes.sql`) e workflow n8n `Helô - Memória: anotar acertos e falhas` (`Yl2d3HRgO9adJWzw`, publicado, todo dia às 6h). Só SQL: **sem modelo, sem custo de tokens**. Grava em `helo_memoria` candidatos **`sugerida`** (origem `automatica`), por lead e só com ids (sem nome): consulta fechada pela Helô que **compareceu** (acerto), que **faltou** (a revisar) e **resposta repetida barrada 2 vezes ou mais** (a revisar). **Sugestão nunca entra no prompt** (a leitura só pega `aprovada`; as 10 aprovadas seguem as mesmas), então a Helô não aprende com o próprio erro e o custo não muda; quem aprova é uma pessoa, por SQL. Rodada inicial: 25 sugestões (11 acertos, 13 faltas, 1 repetição). Revisar: `select * from helo_memoria_para_revisar;`; aprovar com `update helo_memoria set status='aprovada', titulo=…, texto=…, aprovado_por=…, aprovado_em=now() where id=…` (e arquivar um dos 10 atuais, pelo teto); descartar com `status='arquivada'`. **Atenção:** o texto automático só aponta a conversa a revisar, não é regra pronta. **Ainda aberto:** a ordem de corte dos 10 itens põe os da clínica por último (proposta separada); 13 das 24 consultas fechadas pela Helô terminaram em falta, vale olhar com `crc-senior` (no-show).
- **03/12** — **Aviso de remarcação ao número de atendimento + consultas sem evento no Google.** (1) `Helô - Aviso de remarcação` (`xezDICu70BuH9uac`, versão `95d755d2…`) agora avisa o **número de atendimento da clínica** (`clinicas.whatsapp`, com DDI 55) **e** o admin, e deixou de valer só para a clínica 39 (vale para qualquer clínica; hoje só a 39 tem consultas com aviso). Falha num envio não impede o outro nem repete o aviso. Não testado ao vivo (exige remarcação real). (2) **Consultas abertas sem evento (5): nenhum evento foi criado**, por regra do dono (só criar se houver vaga, dentro do expediente e sem bloqueio). Conferência no espelho `agenda_ocupados` (atualizado em 03/12): 4 das 5 **já têm evento na agenda**, criado à mão pela clínica; criar outro duplicaria e conflitaria. Ligados ao id do evento existente (nome igual e mesmo início): consultas 54 (Márcia), 59 (Helena Zanarolli) e 60 (Luzineide), que agora sincronizam em remarcação. Ficaram sem ligação: 61 (painel diz 08/12 09:30; evento da clínica às 09:00) e 46 (lead "Maria", 10/12 09:30; só há "Maria Vieira Fagundes" às 09:00, nome não confere). Nos dois a agenda está ocupada no horário, então não se cria evento; decisão do atendimento.
- **03/12** — **Histórico de remarcação na tela.** Na aba Agenda do Atendimento, cada consulta mostra "Remarcações (n)": horário anterior → novo (com o profissional, se mudou), quem remarcou (Helô ou equipe) e quando. Leitura em `carregarRemarcacoesDoLead` (`src/lib/dados/agenda.ts`), repassada por `page.tsx` e `ConversaReal` até `AbaAgenda`. Só leitura; o gatilho do banco continua sendo quem grava. A tabela já tem RLS de leitura por operação. Sem migration. `tsc` limpo; não conferido no navegador.
- **03/12** — **Remarcação feita no painel agora é sincronizada pela Helô (URGENTE, 2ª parte).** Diretriz do dono: tirar responsabilidade do CRC e deixar a Helô fazer; nada de depender de variáveis na Vercel nem de alguém lembrar. **Novo workflow `Helô - Sincronizar remarcação do painel`** (id `4OMVJA7NRVzGIs7o`, publicado, versão `fb203a8c…`): a cada 3 min lê `agendamento_remarcacoes` com origem CRC ainda não sincronizada (espera 2 min para a equipe terminar de ajustar; várias edições seguidas viram uma só), **atualiza o evento do Google (ou cria, se a consulta do painel não tinha)**, grava o `google_event_id`, **zera os lembretes de 24 h e 2 h** para o novo horário e **envia ao lead o template de reagendamento** (o mesmo da Helô). Duração só do cadastro do procedimento (sem inventar). **Falha** (Google fora, sem duração, template não enviado) avisa o **número de atendimento da clínica** (lido de `clinicas.whatsapp`, vale para qualquer clínica) e o admin, uma vez por remarcação; remarcação só de data, sem hora, fecha em silêncio. Nenhuma mudança no painel nem variável nova: o painel só grava, como já fazia. Migration `remarcacao_sincronizacao` (colunas `sincronizada_em` e `sincronizacao_erro`, índice parcial). **Não testado ao vivo**: não havia remarcação pendente e um teste real mexeria na agenda do Dr. Geronimo e escreveria a um lead; a consulta SQL foi validada no banco e o n8n não acusou erro de configuração. A primeira remarcação real no painel é o teste. **Sobra:** consultas do painel sem evento no Google (5 abertas) só ganham evento quando forem remarcadas; mostrar o histórico na tela; o `Helô - Aviso de remarcação` continua avisando só o admin (decisão antiga do cliente; conferir se deve ir ao número de atendimento).
- **03/12** — **Remarcar sem criar segunda consulta (URGENTE), primeira parte.** **Achado (leitura):** a regra já existia nos dois lados. A Helô tem a operação `reagendar` (atualiza o mesmo registro e o mesmo evento do Google, zera os lembretes e envia o template de reagendamento), e `criar` já recusa quando o lead tem consulta aberta ("Você já tem uma consulta marcada…"). O painel (`marcarConsulta`) também atualiza a consulta aberta em vez de criar outra. No banco **não há lead com duas consultas abertas hoje**; o único par recente (lead 181, ids 33 e 34, 12/11) é de antes da trava. **Lacunas reais:** (1) nada guardava o horário antigo; (2) `reagendar` só achava consulta com `google_event_id`, e **5 das 11 consultas abertas (as feitas pelo painel) não têm evento**, então a Helô dizia que não havia consulta a remarcar; (3) o painel muda a linha mas **não mexe no evento do Google nem avisa o lead** (o evento antigo continua ocupando o horário). **Feito:** (a) migration `historico_de_remarcacao` (`supabase/historico-de-remarcacao.sql`): tabela `agendamento_remarcacoes` e gatilho `trg_registrar_remarcacao` em `agendamentos`, que grava data, hora, profissional e unidade anteriores e novos, a origem (IA = n8n, CRC = painel) e o autor; só conta consulta que continua "Agendada" (desfecho não é remarcação). Testado com rollback: 1 linha por remarcação, nenhuma quando só o texto muda. (b) `Helô - Agenda`, versão `4ab6eaeb…` (reverter: `2669d2b7-9191-442b-96f4-45634fc1d93c`): `reagendar` passa a achar consulta sem evento, **cria o evento no Google e grava o id** (novos nós `Consulta ja tem evento no Google?` e `Criar evento no Google (reagendar)`; a query de atualização usa `coalesce`). **Não testado ao vivo** (enviaria WhatsApp ao lead); o desenho foi validado pelo n8n, o próximo `reagendar` real é o teste. **Falta (pendência 8):** o painel atualizar o evento do Google e enviar a nova confirmação; mostrar o histórico na tela.
- **02/12** — **Alerta de falha da agenda (n8n), pedido do dono.** Novo workflow `Helô - Alerta de falha da agenda` (id `NFa6VAV3vPKjGH7i`, publicado): é o *error workflow* do `Helô - Agenda` (id `s1pYrVWlpANLrNZZ`). Quando uma execução da agenda falha, manda no WhatsApp, pela instância `helo-base` (mesma do aviso de agendamento), o motivo, a etapa e o número da execução para o **número de atendimento (5511919638782, onde a CRC vê)** e para o **admin (5561984188473)**; **regra corrigida a pedido do dono (03/12): alerta só em último caso**, ou seja, só quando o erro for de acesso ao Google (credencial), e **no máximo 1 vez a cada 24 h**; qualquer outro erro da agenda não gera mensagem (a regra inicial de 1 alerta a cada 30 min foi reprovada). Única mudança no workflow existente: a configuração `errorWorkflow` da agenda (nenhum nó alterado; reverter com `errorWorkflow = DEFAULT`). O `Helô - base` e o prompt **não foram alterados**. **A credencial `Google Calendar account` está conectada** (conferido pelo dono; não precisa reconectar). **Teste feito só para o admin (03/12):** mensagem "TESTE" enviada por um workflow temporário (arquivado depois); isso prova o envio, mas **não** o disparo pelo erro real, que só se confirma na próxima falha. **Prompt:** ajustar só se for realmente necessário e com intuito de melhoria (decisão do dono); os casos T508 ficam como referência. Pendência 7 atualizada.
- **02/12** — **Auditoria do atendimento 508 (conversa ruim que virou agendamento) e casos de teste, só leitura; nada de produção alterado.** Relatório em `docs/AUDITORIA-ATENDIMENTO-508.md`. A Helô **não criou** o agendamento: ficou 5 confirmações em laço (2 idênticas) e **a CRC criou** a consulta (3 h depois), que ficou com a etiqueta "realizado pela Helô (IA)". Erros: 6 perguntas de agenda sem oferecer horário, promessa de encaixe sem a lista, "fica bloqueado" antes de a ferramenta criar, sem frase de valor da avaliação, tom de eco ("Entendo/Perfeito, Marcelo") e a CRC revelou ser IA culpando a Helô. 9 casos de teste (T508-1 a T508-9) para o prompt. Casos semelhantes desde 15/11: 8 leads com mensagem idêntica em sequência; 508, 516 e 533 com etiqueta da Helô e fechamento da CRC (508 compareceu, 516 e 533 faltaram; amostra pequena). **O pedido de acompanhar a consulta estava superado:** ela aconteceu em 30/11 (Compareceu). **Causa lida no n8n (só leitura):** a execução do 508 foi apagada (retenção a partir de 27/11 22:38 UTC), mas no caso 533, mesmo padrão, o `Helô - Agenda` falhou com `credential-invalid` ("Google Calendar account needs to be reconnected"); houve 96 execuções com erro até 01/12 às 19:39 UTC, depois sucesso. Provável causa do laço e do agendamento não criado; sem alerta à CRC. Hipótese: aplicação Google em modo de teste expira o token em 7 dias. **Lead sem resposta:** o 508 escreveu em 02/12 às 18:30 ("passei na consulta com ele ontem") e está em Comparecimento, onde a Helô não responde; a CRC precisa responder.
- **02/12** — **Análise da primeira abordagem da Helô (sem resposta), só leitura; nada de produção foi alterado.** Pedido: poucos leads respondiam à saudação "Oi! Tudo bem? Muito prazer, aqui é a Helô… como você se chama?". Dados da clínica 39 (Supabase e n8n lidos, sem escrita): em 45 dias, 457 de 472 leads de WhatsApp escreveram primeiro e nenhum ficou sem mensagem. Nos últimos 3 dias, 50 leads novos: **saudação padrão** em 42 (22 responderam, 52%; 55% sem 2 golpes), enviada 10 a 15 min depois do lead; **outra abertura** em 7 (5 de 6 respondendo, sem o caso 577), resposta em ~13 s desde 02/12 às 16:38, quando `atendimento_delay_minutos` virou 0. Fisher p ≈ 0,21: amostra pequena, e **velocidade e texto estão misturados**, então a causa mais provável é a espera, não o texto (hipótese). Quem envia: a saudação fixa é do workflow `Helô - Atendimento Pendente (checagem)` (nó `Montar mensagem de abertura`, remetente IA, a cada 1 min), que só atinge lead **sem nenhuma mensagem**; a Helô do `Helô - base` responde quando o lead escreve. **Pedir o nome tinha valor** (o nome do WhatsApp estava errado no caso 577); o problema é a hora e o modo. Caso 577 examinado: o preço foi dado depois de o lead perguntar (a regra foi cumprida); a saudação fixa saiu 12 s depois de a Helô já ter respondido. **Problemas reais, sem correção feita:** (a) essa saudação fixa pode sair depois de a Helô já ter respondido; (b) "poucas vagas" é frase prescrita pelo prompt e não é conferida com a agenda real, foi repetida duas vezes no mesmo caso, e "as próximas vagas devem abrir em breve" foi dito sem oferecer horário; (c) a resposta a "a avaliação tem que pagar?" ficou pouco clara. **Contradição não resolvida:** os leads 579 e 580 tinham mensagem e receberam a saudação, embora a consulta do workflow exclua quem tem mensagem; as execuções antigas não estavam acessíveis. **Recomendação aceita:** não mexer em saudação, texto ou prompt durante a medição; em **10/12** rodar uma vez a consulta (taxa de resposta do regime novo, a partir de 02/12 às 16:38, contra a linha de base de 52%) e ler cerca de 5 conversas novas. Lembrete agendado para 10/12 às 09:00.
- **02/12** — **Skill `crc-senior` (metodologia de CRC sênior da Helô) e auditoria de integração.** Nova skill em `.claude/skills/crc-senior/` (`SKILL.md`, 17 módulos em `references/` e `tests/verificar.py`): fundamentos, psicologia do consumidor, qualificação em 6 níveis, humanização, valor, persuasão ética, 14 objeções, agendamento e compromisso, no-show, follow-up por estágio, WhatsApp, jornada, métricas (aponta para `gestor-comercial`), isolamento por clínica, limites clínicos, matriz de auditoria de 15 critérios e biblioteca de 17 casos. Complementa `gestor-comercial` (gestão) e `crc-sdr-herval` (resposta a uma conversa), sem duplicá-las; as regras de produção do prompt do `Supervisor1` prevalecem e estão resumidas no `SKILL.md`. **Auditoria documental** em `docs/CRC-SENIOR-INTEGRATION-AUDIT.md` (hipóteses sobre agendamento frágil e no-show, 11 melhorias, onde aplicar e o que exige validação; leitura somente, de docs, prompt versionado e textos de templates/régua da clínica 39; o n8n ao vivo não foi lido). **Nada de produção foi alterado:** nenhum workflow, prompt, banco, agente, credencial, memória, régua ou template. Validação: `verificar.py` (estrutura, links, segurança, regras objetivas nas falas de exemplo); 8 simulações de atendimento com sessões novas (executor sem a biblioteca de casos; correção minha, não cega): S1, S4, S6 e S7 aprovadas de primeira; S2, S3 e S8 falharam em acolhimento, compromisso e gramática, a skill foi ajustada e os retestes passaram; S5 passou com ressalva de estilo. Mede a metodologia, não a Helô real (resultado em `tests/simulacoes.md`).
- **02/12** — **Skill `gestor-comercial` (Gestor Comercial Sênior) no projeto.** Nova skill de gestão comercial para clínicas de estética em `.claude/skills/gestor-comercial/` (`SKILL.md`, 10 referências e `tests/`): indicadores com denominador explícito e coortes, diagnóstico em 9 etapas, CRC/SDR, CRM, pessoas, marketing, vendas, relatórios, planos de ação e isolamento entre clínicas. Benchmarks (agendamento 15–20%, comparecimento 6–10%, show-rate 70–80%) entram só como referência gerencial. Complementa `crc-sdr-herval` (conversa com o lead), sem duplicá-la. Não toca em Helô, banco, n8n nem regras da CRC. `.gitignore` ajustado (`.claude/*` + `!.claude/skills/`) para a skill ser versionada. Validação: `tests/verificar.py` (contas, estrutura, links, sem dado sensível) passou; bateria comportamental T1–T9 rodada em sessões novas (executor sem os critérios; correção minha, não cega): 1ª rodada aprovou T1, T2, T6, T8 e T9 e reprovou T3, T4, T5 e T7; `SKILL.md` ganhou a seção "Mínimos por tipo de entrega" (inclui prazo proposto em planos) e o modelo de relatório ganhou faturamento por avaliação; os quatro foram aprovados nos retestes. Limite: aprovações de reteste vieram após ajustar a skill às falhas, uma execução por teste; vale nova rodada com cenários diferentes e outra pessoa corrigindo (registro em `tests/testes-validacao.md`).
- **02/12** — **Helô só pausada em Outros Contatos.** A reativação anterior só cobriu as quatro etapas sem envio; sobravam mais de 130 leads pausados em Em Contato, Reagendamento, F1–F7, Agendamento, Nutrição e Comparecimento. Causa: o gatilho `trg_helo_pausar_ia_apos_humano` (em `mensagens`, função `helo_pausar_ia_apos_humano`) pausava a Helô no primeiro envio humano em qualquer etapa da clínica 39, e voltou a pausar 2 leads logo após a primeira reativação. Migration `remover_pausa_automatica_apos_mensagem_humana`: gatilho e função removidos e reativados todos os pausados fora de Outros Contatos, exceto os 3 de Venda Perdida que pediram para não ser contatados. Estado: 44 pausados em Outros Contatos e 3 em Venda Perdida. A pausa manual do CRC no painel segue valendo. Efeito: não há mais pausa automática quando um humano assume; a equipe pausa à mão se quiser a conversa só sua.
- **02/12** — **Regras novas da Helô: etapas sem envio e resposta em até 1,5 min.** (1) Etapas em que a Helô **nunca** responde nem envia: Outros Contatos, Comparecimento, Venda Ganha e Venda Perdida (já travado no n8n pela `trava6_ok` em `Rota Atendimento1`; nada mudou no workflow). Nelas a pausa da Helô deixou de importar: **Outros Contatos continua pausado (decisão do dono, "por garantia"):** o gatilho `leads_pausar_ia_em_outros_contatos` foi restaurado (migration `restaurar_pausa_automatica_outros_contatos`) e os 42 leads voltaram a `pause`; só os nomes de quem pausou em 29 deles se perderam. Reativados os de Comparecimento (12) e ( Venda Perdida reativada exceto 3 leads pausados porque "pediram para não ser contatados", mantidos pausados de propósito). Migrations `remover_pausa_automatica_outros_contatos` e `helo_resposta_ate_1min_e_reativar_etapas_sem_envio`. (2) **Sem espera de 10 min**: `clinicas.atendimento_delay_minutos` da 39 foi de 10 para 0 (Trava 5 e Trava 2 do n8n liberam na hora) e a coluna ganhou CHECK (null ou 0–1), então nenhuma clínica volta a ter espera maior que 1 min. (3) Painel: leads nessas quatro etapas não entram mais em "Aguardando resposta" (`encerrado` em `ListaAtendimentos.tsx`). Não foi para `helo_memoria` de propósito: a memória é o que a Helô lê na conversa e a regra é travada por código antes dela falar; a memória está no teto de 10. **Achado crítico (publicado):** o `Helô - Atendimento Pendente (checagem)` estava com a versão ATIVA antiga (a cada 5 min, sem filtro de etapa nem corte de data; mandaria "como você se chama?" a lead antigo sem mensagem humana assim que a espera virou 0), e a versão corrigida de 26/11 (a cada 1 min, só lead sem nenhuma mensagem, corte 26/11, 4 etapas excluídas) ficou só como rascunho. Publicada em 02/12 (`23f7f533…`; reverter: `67d68b9f…`). Nenhum envio indevido antes disso (conferido). Leads 579 e 580 ainda esperaram 10–15 min porque entraram antes da mudança. **Lead real sem resposta:** 494 Neide (disse que o problema é dinheiro; a guarda barrou a resposta da Helô como repetição de "sinto muito por esse momento" e ninguém respondeu), 578 Marli (disse o nome e não foi respondida) e 208 Rosana (estava pausada na hora): a equipe precisa responder. **Em aberto:** o corte de 10 min de "primeira faixa de espera" nos Relatórios (`lib/atendimento.ts`) segue como régua de métrica; ajustar se o dono quiser.
- **02/12** — **Atendimento, rodada de ajustes**: (1) fila: follow-up da régua
  (F1–F7) e templates contam como retorno da clínica, então quem recebeu
  follow-up sai de "Aguardando resposta"; filtros "Em Atendimento" e "Aguardando
  Resposta" deixam de exigir etapa E última fala ao mesmo tempo (esvaziavam a
  lista); ordem por mensagem mais recente em todas as seções; novo filtro por
  etapa do funil. (2) áudios: o áudio do lead guardado no R2 não tocava porque
  "Baixar do R2" não entrega o vínculo de item e a resposta quebrava (workflow
  `Helô - Mídia do atendimento` corrigido e publicado); `Helô - base` passa a
  gravar `midia_id` das mídias enviadas pelo celular da clínica (publicado);
  player com 1x/1,5x/2x; rota de mídia aceita `Range`. (3) scroll: o chat não
  volta mais ao fim a cada atualização de 10 s. (4) `loading.tsx` no painel para
  retorno imediato ao clicar. **Depois (mesmo dia):** `Helô - base` passou a guardar no R2 (via `Helô - Guardar mídia`, origem `crc`) a mídia enviada pelo celular da clínica, em ramo paralelo que não trava o fluxo; publicado. **Em aberto:** áudios do CRC anteriores a hoje não
  têm id (não tocam); áudio do lead antigo fora do R2 (18) depende da
  Evolution; medir a lentidão real dos cliques (o `layout` do painel consulta o
  banco a cada navegação).
- **02/12** — **Fase 3 (tela de aprovação e sugestões automáticas) DESCARTADA pelo dono.** Chegou a ser feita e foi desfeita por inteiro: código do painel revertido e migration `helo_memoria_aprovacao_desfeita` (tirou políticas, função e coluna `aprova_memoria_helo`; `helo_memoria` voltou a ser só do n8n, sem acesso do painel). Nada foi criado no n8n. A memória segue sendo mantida por SQL.
- **02/12** — **Fase 2: Helô sem nada fixo de uma clínica (PUBLICADA em 02/12)**. `Helô - base`: versão ativa `0578c9a3…`; para reverter, publicar `f1ef1033…`. O que mudou: (1) `Contexto e Travas` passou a trazer `nome_exibicao`; (2) nó novo `Perfil da clínica` (`perfil-da-clinica.js`) monta do cadastro "o Dr. Geronimo"/"a Dra. X", "ele/ela", o aviso de gramática e `gratuita` (avaliação = cortesia); (3) o prompt do `Supervisor1` (`prompt-supervisor.txt`) usa esses campos: saíram os 15 "Dr. Geronimo", os dois `/geronimo/i` e o "ele" fixo; os trechos de cortesia/vagas só entram se a avaliação é cadastrada como cortesia (clínica que cobra recebe "siga Sobre a avaliação inicial"); (4) `Conferir endereço` não tem mais "Mediterrâneo 290 … Jardim do Mar": rua, número e pedaços saem do endereço cadastrado, e a troca de "gratuito" por "cortesia" só vale para avaliação cadastrada como cortesia (senão a frase sai); (5) a guarda marca "endereço enviado" pela rua cadastrada em vez de `/mediterr/`. Provas: o prompt renderizado da clínica 39 é idêntico, byte a byte, ao anterior; as clínicas 18 e 28 não carregam nada do Dr. Geronimo; `Conferir endereço` dá o mesmo resultado do código antigo em 11 casos reais da 39; todos os testes anteriores seguem OK (`testes/test_perfil.js`, `test_conferir_endereco.js`). **Ainda fixo de clínica (fora do escopo):** o sub-workflow `Helô - Agenda` tem `clinicaId === 39` (cor, título e descrição do evento do Dr. Geronimo), e `especialidades.ativa` é global (pausar um procedimento pausa para todas as clínicas). **Falta:** acompanhar as primeiras conversas reais (39 e as clínicas de teste 18 e 28) para ver se algo saiu diferente.
- **02/12** — **Agenda sem duração padrão** (`Helô - Agenda (Google Calendar)`, versão `2669d2b7…`; reverter: `bf87a1eb…`). Regra do dono: a duração da consulta é de cada clínica e procedimento, não existe padrão. Removido o `DURACAO_PADRAO = 40` dos nós `Validar pedido de criacao` e `Validar pedido de reagendamento` e o `: 40` de `Resposta para a IA`. Quando a duração não pode ser resolvida (clínica com mais de uma especialidade ativa e lead sem interesse registrado): a consulta de horários não calcula nada e devolve "pergunte qual procedimento", e criar/reagendar recusam com a mesma pergunta; nada é marcado com duração inventada. Testado localmente (sem duração, 60 e 90 min). Memória global nova (id 20, "Duração da consulta é de cada clínica e procedimento"), seed em `supabase/helo-memoria.sql`. **Cadastro também sem padrão:** migration `especialidades_duracao_sem_padrao` (tirou o `default 40` da coluna; `supabase/especialidades-duracao-sem-padrao.sql`), formulário de procedimento novo chega com a duração vazia e obrigatória (`ListaEspecialidades.tsx`), e o painel de agenda (`PainelAgenda.tsx`) mostra só a hora de início quando não há duração, em vez de somar 40. **Atenção:** dos procedimentos cadastrados só Blefaroplastia (60) e Diástase Abdominal (60) têm duração conferida; os demais estão com 40 (e Harmonização Corporal com 30) do catálogo inicial, provisórios, e precisam ser revisados por clínica antes de entrar em atendimento. A clínica de teste 18 tem 3 procedimentos ativos (Blefaroplastia, Cervicoplastia, Clareamento Dental): lead sem interesse registrado cai no caso "pergunte o procedimento".
- **02/12** — **Duas opções em DIAS DIFERENTES** (prompt do `Supervisor1` + nó `Guarda de horários e ficha`; `Helô - base` versão `f1ef1033…`; reverter: `ee42aa70…`). Regra do dono: a oferta é "terça, 15/12 às 10h ou quinta, 17/12 às 11h", nunca dois horários no mesmo dia (a consulta dura 60 minutos). Prompt: regra reescrita com exemplo certo e errado, sem número fixo de minutos (vale para qualquer clínica), 141 caracteres menor. Guarda: casa cada horário citado ao dia mencionado antes dele (antes, "15h" de quarta era contado também na terça); se a resposta tem 3+ horários ou 2 no mesmo dia, refaz a oferta com o mais próximo + o mais próximo em outro dia (mesmo período do dia quando possível), mantendo o acolhimento. Só existe um dia livre: mantém dois horários dele. Correção: o item arquivado da memória dizia "40 minutos"; o certo é 60. **Atenção:** a duração vem de `especialidades.duracao_minutos` da especialidade do lead ou da única especialidade ativa da clínica (Blefaroplastia = 60); se a clínica ganhar uma segunda especialidade ativa e o lead não tiver interesse registrado, o sistema cai no padrão de 40 minutos (`DURACAO_PADRAO` no sub-workflow `Helô - Agenda`).
- **02/12** — (substituída pela entrada acima) **No máximo duas opções de horário, por código** (nó `Guarda de horários e ficha`, `Helô - base` versão `ee42aa70…`; reverter: `3168c05a…`). Caso real: lead 573 recebeu "10h, 10h30 ou 11h". Agora, se a resposta cita 3 ou mais horários da agenda, a guarda fica com os dois mais próximos, mantém os blocos de acolhimento sem horário e troca o bloco de horários por uma oferta única com a pergunta de encaixe; a ficha registra só os dois. Testes em `n8n/helo-estado/testes/test_n12.js`.
- **02/12** — **Coletor de tokens** (workflow n8n `Helô - Coletor de custo (tokens)`, id `bmk9hjDlcwuixw6k`, ativo, a cada hora no minuto 7; credencial `Helô Custos`). Grava `tokens_entrada` e `tokens_saida` em `helo_custo` por resposta. Primeiro teste real: 12 respostas, média de ~11.900 tokens de entrada e ~125 de saída por resposta. Consulta de custo: `select * from helo_custo_diario order by dia desc` (chamadas, leads, repetições barradas, máximo de chamadas de um lead, tokens). Falta só converter tokens em dólar: depende do preço do `gpt-5.4-mini` (entrada, entrada em cache, saída), que o dono precisa informar. O n8n só guarda execuções desde 27/11, então o pico de 25/11 (US$ 1,56) não pode ser auditado. Média informada: ~US$ 0,50/dia por cliente (US$ 4,52 de 22/11 a 02/12).
- **02/12** — **Registro de chamadas ao modelo** (`helo_custo`, view `helo_custo_diario`, `supabase/helo-custo.sql`; `Helô - base` versão `3168c05a…`; reverter: `3241aa01…`). Primeira conversa real após as mudanças (lead 573, 12:48–12:50 UTC): ficha, guarda e gravação funcionaram sem erro.
- **02/12** — **Memória de conhecimento da Helô, fase 1** (tabela `helo_memoria`,
  `supabase/helo-memoria.sql`; n8n `Helô - base`, versão `69e6b505…`; reverter: `2e02a935…`).
  Camadas: ficha do lead (já existia), **clínica** (`clinica_id` = X) e **Herval**
  (`clinica_id` nulo, vale para toda clínica). Só entram no prompt itens `aprovada`;
  sugestões nascem `sugerida`. `Ler estado da conversa` traz as aprovadas (globais + da
  clínica do lead) e `Montar situação…` as acrescenta ao `estado_texto`.
  **Regra de custo (a Helô está no limite de gastos):** a memória só pode crescer se o
  prompt encolher na mesma medida. Hoje só título e texto (nunca o exemplo), no máximo 10
  itens, ≈2 mil caracteres (~500 tokens, ~4% do prompt); entra só o que o prompt ou o
  código ainda não garantem. A primeira versão tinha ~8 mil caracteres; foi enxugada no
  mesmo dia (versão `3241aa01…`; 10 itens arquivados, 9 reescritos mais curtos).
  Carga inicial (19 itens, aprovados por Pedro; 9 seguem ativos, 10 arquivados por duplicar o prompt/código) tirada de atendimentos que levaram à
  consulta (leads 336, 206, 123, 162, 66) e das conversas com erro (508, 551, 425, 493):
  14 globais (8 boas práticas, 6 erros, sem nome de clínica nem de paciente) e 5 do
  Dr. Geronimo (dias/horários, acompanhantes, política de cortesia, endereço, um exemplo
  completo). **Falta (fases 2 e 3):** tirar "Dr. Geronimo", a cortesia e o regex
  "mediterr" do prompt e da guarda para servirem a qualquer clínica (testar com as 3
  clínicas antes); sugestões automáticas (guarda barrou, agendou direto, agenda recusou);
  tela no painel para aprovar/arquivar. Só existe 1 clínica real (39); as outras duas são
  de teste.
- **02/12** — **Guarda anti-repetição e revisão gramatical** (n8n `Helô - base`, versão
  `2e02a935…`; reverter: `3d66b310…`). Código em `n8n/helo-estado/`.
  1. **Repetição barrada por código** (nó `Guarda de horários e ficha`): se a pessoa
     respondeu "sim", "ok", "obrigada" a uma pergunta de confirmação e a Helô ia perguntar
     de novo, ou se a resposta é quase igual a uma das 3 últimas, nada é enviado. A ficha
     não muda e abre-se a tarefa `Helô travada - repetição barrada` (30 min) para a
     equipe. Não vale quando a pessoa fez uma pergunta (aí repetir é legítimo).
     As últimas respostas vêm de `Ler estado da conversa` (`ultimas_ia`).
  2. **Gramática**: "reforçe" → "reforce"; regra do nome do prompt estava sem acentos
     (reescrita); exemplos renumerados; referência a regras inexistentes removida. No
     banco: "em todas os níveis" → "em todos os níveis", "cases" → "casos", "independente"
     → "independentemente" (cadastro da clínica 39); ponto/vírgula do endereço, "*Lembrete
     de Consulta *" (negrito quebrado), "bolsas de gordura  das", "Porém dessas" e uma
     frase com concordância errada nos templates; ponto final no follow-up F4 padrão.
  3. **Objeções antigas apagadas** (6 linhas padrão, `clinica_id` nulo, ids 1–6, que mandavam
     falar "cancelamos sem custo", "parcelamos em até 12x" e oferecer resumo de valores).
     A clínica 39 mantém as suas 6 respostas próprias (uma por chave).
  A régua de follow-up (F1–F7) **não foi alterada**.
- **01/12** — **Helô com ficha de estado e agenda como passo fixo** (n8n `Helô - base`,
  `Helô - Agenda`; código em `n8n/helo-estado/`, tabela em `supabase/helo-estado.sql`).
  Respostas ao pedido "a Helô precisa parar de errar e de repetir":
  1. **Ficha por lead** (`helo_estado`): o que foi oferecido, escolhido, agendado ou
     falhou, e o que já foi dito (endereço, cortesia). Entra no prompt como fato, junto
     com a última mensagem enviada, para ela não repetir pergunta.
  2. **Agenda consultada em TODA mensagem, antes de a Helô responder.** O sub-workflow
     devolve `horarios_livres` já calculados (expediente, almoço, dias fechados, eventos
     do Google, 3 h de antecedência). A Helô só pode oferecer horário dessa lista; um
     **guarda de saída** troca por 2 horários válidos qualquer data/hora fora dela. Se o
     Google não responde, ela não cita horário nenhum.
  3. **Escolha do lead vira gravação direta**, sem a IA: se ele escolhe um horário já
     oferecido ("quarta 17:00", "a primeira", "sim" havendo uma só oferta), o workflow
     cria no Google, grava no banco, move para Agendamento e manda o template de
     confirmação. Também grava a troca na memória de chat (`n8n_chat_histories`).
  Publicado como versão `3d66b310…` do `Helô - base` (reverter: `bc75664a…`).
  **Ainda não validado com lead real**: conferir as primeiras execuções.
  O item 4 (barrar repetição por código) saiu em 02/12. A régua de follow-up não muda:
  só existe F1–F7, sem follow-up de venda para pós-operatório.
- **01/12** — Google Agenda reconectado pelo dono; `Espelho da agenda` voltou a rodar.
- **01/12** — **Helô enrolando depois da escolha do lead: causa raiz = credencial do
  Google Agenda vencida** (n8n, credencial `Google Calendar account`, "needs to be
  reconnected"). Desde ~24/11 **toda** chamada do sub-workflow `Helô - Agenda (Google
  Calendar)` falha ao consultar horários, então a Helô não fechou nenhum agendamento
  (0 de 7 no período; último por IA em 23/11) e, caindo no roteiro de "veio erro",
  repetiu "só para eu deixar tudo certinho… correto?" (10 leads, 30 mensagens, ex.: lead
  551 em 01/12). `Helô - Espelho da agenda (ocupados)` falha pelo mesmo motivo a cada
  10 min, então a Agenda do painel também está sem os horários ocupados. **Ação do dono:
  reconectar a credencial no n8n (Credentials → Google Calendar account → Reconnect).**
  Não corrigível por código/MCP: exige o login Google. Ver pendência 0.
- **01/12** — Prompt do `Supervisor1` (n8n): a pergunta de encaixe na rotina passou a ir
  **junto da oferta**; escolhida uma opção, a Helô chama a agenda na hora, sem mensagem
  antes. Correção secundária (a regra antiga também gerava dupla confirmação). Publicada
  como versão `bc75664a…`; para reverter, restaurar `7703ae1a-4114-438b-8ddb-dc0241f6e5e7`.
  Mover para *Agendamento*, registrar no Google/painel/banco e `fechado_por = 'IA'` já
  eram feitos pelo sub-workflow; a confirmação sai só pelo template
  `agendamento_confirmacao` (existe apenas para a clínica 39, a única cliente).

### Novembro/2026 — semana 24–25 (Pacientes e métricas)
- **25/11** — Indicador de agendamento sobre **quem respondeu**. (`fa47092`, PR #88)
- **24/11** — Outros Contatos voltam à lista do Atendimento e de Pacientes (fora
  das contas); Atendimento sem Outros Contatos e mensagens lidas em páginas.
  (PR #87)
- **24/11** — Pacientes: filtro *Venda Perdida*; no-show só até hoje. (PR #86)
- **24/11** — Relatórios: rótulos de Follow e de não qualificados dizem o que
  contam; correção de aspas que quebravam o JSX.
- **24/11** — **Comparecimento pela data da consulta** na Visão Geral e nos
  Relatórios. (PR #85)
- **24/11** — **Seção Pacientes**: lista, filtros, ações em lote e menu por
  paciente. (`f24d8e1`, PR #84)
- **24/11** — Atendimento: trocar a etapa do lead pelo selo do cabeçalho. (PR #83)
- **24/11** — **Vendas do lead**: valor pago, procedimento e data no Funil e no
  Atendimento. (PR #82)
- **24/11** — Relatórios leem todas as mudanças de etapa; Visão Geral: cancelada
  fora de "sem baixa". (PR #81)

### Novembro/2026 — semana 17–19 (Fila de Tarefas e métricas)
- **19/11** — **Fila de Tarefas liberada para o cliente**, recortada pela própria
  clínica.
- **18/11** — Fila: avisos por lead respeitam o filtro de clínica (PR #80); cores
  da distribuição em três níveis (PR #79); correção retroativa fica sem tempo
  medido (PR #78).
- **17/11** — Rodada de ajustes de métrica: Leads Recebidos sem Outros Contatos;
  no-show por complemento do show-rate; Fila conta contato pela etapa; alerta de
  Reagendamento sem baixa e base ao lado de cada taxa; no-show = falta +
  cancelamento; mesma lista de períodos; Qualificado começa em F1; Fila com
  primeira faixa de 10 min e tempo até o primeiro contato; Relatórios contam
  todo lead e campanha vira coluna.
- **14/11** — Fila de Tarefas: alerta humano pode ser marcado como feito.

### Novembro/2026 — semanas 03–11 (Atendimento, templates, celular)
- **10–11/11** — Atendimento com filtro de cliente (lista todas as clínicas).
- **05–06/11** — **Templates de WhatsApp** lendo e gravando no banco (editar
  bolha apaga o arquivo órfão; espera das bolhas com valor e unidade; modo
  leitura na conta do cliente). Cliente individual escolhe unidade e horário de
  quem atende. Lead sem cliente fica fora da conta.
- **04/11** — **Painel no celular**: viewport, menu lateral em gaveta, tabelas
  viram cartões abaixo de 768 px, Funil com rolagem com encaixe, `dvh`. Fluxo de
  **recuperação de senha**. Visão Geral: consulta sem baixa fora das taxas.
- **01–02/11** — **Google Agenda**: horários ocupados na grade da Agenda;
  correção de vazamento de agenda entre clínicas; fim da consulta vem da
  duração da especialidade.

### Outubro/2026
- **22/10** — Templates: mensagem honesta de tela pendente; Integrações deixa de
  mostrar "Conectado" falso.
- **20/10** — Quebra de Objeções: sai a coluna "Usos" (número inventado).

### Antes (setembro–outubro/2026, ver docs)
- **Área de Atendimento** em 6 fases, 175 invariantes (`docs/entrega-area-de-atendimento.md`,
  PR #13): conversa lead↔Helô, ligações e notas, ficha por clínica, tela de 3
  colunas e 4 abas, régua das 6 tentativas, Fila de Atendimento.
- **Cérebro da IA / n8n**: workflow `Helô - base`, travas, pausa da IA por lead,
  envio manual do CRC (código pronto, ligação pendente), áudio/imagem
  (`docs/cerebro-ia-queries-e-prompt.md`, §1–15).
- **Base**: login Supabase, perfis, convites, cadastro de clientes, permissões
  por tela, isolamento por clínica (RLS).

---

## Como manter este arquivo

1. Terminou uma tarefa → acrescente uma linha no diário (data, o que mudou, hash
   ou PR) **no mesmo commit** da tarefa.
2. Resolveu uma pendência → tire-a da seção 2 e registre no diário.
3. Descobriu algo novo que ficou por fazer → coloque na seção 2.
4. Mudou uma regra de métrica → atualize a lista "regras vigentes" da seção 1.
5. Atualize a data de "Última atualização" no topo.
