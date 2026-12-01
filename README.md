# Herval AI

Painel operacional da Herval Marketing para clínicas de odontologia, estética e
procedimentos de alto ticket. Mostra o que a **Helô** (IA que atende leads e
pacientes pelo WhatsApp) e o time de CRC estão fazendo: funil, atendimento,
agenda, pacientes, relatórios e a fila de tarefas.

> **Onde o projeto parou, o que falta e o histórico recente:** veja
> [`docs/PROGRESSO.md`](docs/PROGRESSO.md). Este README descreve o que o projeto
> **é**; o PROGRESSO descreve **em que ponto está**.

## Arquitetura em uma olhada

```
WhatsApp (Evolution API) ⇄ n8n (workflows da Helô) ⇄ Supabase ⇄ Painel (Next.js, Vercel)
```

- **Painel** (este repositório): Next.js App Router + React + TypeScript +
  Tailwind + lucide-react. Lê e grava no Supabase.
- **Supabase**: autenticação, dados (leads, mensagens, agendamentos, vendas,
  clientes, profissionais, templates…) e isolamento entre clínicas por RLS.
- **n8n**: os workflows `Helô - base` (atende o lead) e
  `Helô - Envio manual do CRC` (o CRC manda mensagem pela tela de atendimento).
  O painel só fala com o n8n por dois webhooks autenticados por token.

## Identidade visual

Paleta oficial Herval, usada de forma exclusiva (não há outras cores no
projeto):

| Cor    | Código    | Uso                                            |
| ------ | --------- | ---------------------------------------------- |
| Verde  | `#01D800` | destaque, item ativo, ações principais, badges  |
| Preto  | `#000000` | menu lateral, títulos, texto, estado encerrado  |
| Branco | `#FFFFFF` | fundo da página e dos cards                     |

Cinzas são obtidos por transparência do preto (`text-black/60`), para não
introduzir nenhuma cor nova. As cores ficam em `tailwind.config.ts` sob
`herval`.

Logos: `public/logo-light.png` (cabeçalho) e `public/logo-dark.png` (rodapé do
menu). Sem os arquivos aparece um monograma "H".

## Como rodar

> **Atenção:** esta versão do Next.js tem mudanças incompatíveis com o que a
> maioria das referências mostra. Antes de mexer em código de rota/estrutura,
> leia o guia relevante em `node_modules/next/dist/docs/` (veja `AGENTS.md`).

```bash
npm install
cp .env.example .env.local   # e preencha (abaixo)
npm run dev                  # http://localhost:3000
```

Outros scripts: `npm run build`, `npm run start`, `npm run lint`.

### Variáveis de ambiente (`.env.example`)

| Variável                        | Para quê                                                              |
| ------------------------------- | --------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | URL do projeto Supabase                                               |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave pública do Supabase                                             |
| `SUPABASE_SERVICE_ROLE_KEY`     | só servidor: rotas `/api/admin/*`, convite e cadastro                 |
| `N8N_ENVIO_URL`                 | webhook "Entrada do painel" do workflow `Helô - Envio manual do CRC`  |
| `N8N_ENVIO_TOKEN`               | token do envio manual (só servidor, nunca `NEXT_PUBLIC_`)             |
| `N8N_ENVIO_HEADER`              | nome do cabeçalho da credencial Header Auth (padrão `x-helo-token`)   |
| `N8N_MIDIA_URL`                 | webhook que busca áudio/imagem/vídeo de uma mensagem                  |

Enquanto `N8N_ENVIO_*` estiverem vazias, a tela de atendimento avisa que o
envio não está configurado, em vez de fingir que enviou. Em produção as mesmas
variáveis precisam estar na Vercel.

## Telas

Tudo sob `src/app/(painel)/`, protegido por login (`src/proxy.ts`).

| Rota                                         | Tela                                                         |
| -------------------------------------------- | ------------------------------------------------------------ |
| `/visao-geral`                               | Visão Geral: indicadores, taxas, alertas                     |
| `/funil`                                     | Funil de leads por etapa (cards, mudar etapa, venda, perdido) |
| `/atendimento`, `/atendimento/[id]`          | Lista de atendimentos e o chat do CRC com o lead             |
| `/agenda`                                    | Agenda, com horários ocupados da Google Agenda               |
| `/pacientes`                                 | Pacientes: lista, filtros, ações em lote, menu por paciente   |
| `/relatorios`                                | Relatórios (funil, fila de atendimento, campanhas)           |
| `/fila-de-tarefas`                           | Fila de tarefas da Helô e do CRC (aberta também ao cliente)  |
| `/clientes`, `/clientes/[id]`                | Clientes (clínicas): cadastro, unidades, acesso              |
| `/equipe`                                    | Equipe e permissões por tela                                 |
| `/teste-ia`                                  | Simulador da IA                                              |
| `/perfil`                                    | Perfil do usuário                                            |
| `/estrategia`, `/objecoes`, `/especialidades`, `/regua-automacao`, `/templates-whatsapp`, `/integracoes` | Configurações |
| `/login`, `/cadastro`, `/convite/[token]`, `/esqueci-senha`, `/redefinir-senha`, `/confirmar-email`, `/privacidade` | Acesso (públicas) |

### Rotas de API (`src/app/api/`)

| Rota                              | Função                                                     |
| --------------------------------- | ---------------------------------------------------------- |
| `crc/enviar`                      | envio manual do CRC → webhook do n8n                       |
| `crc/midia`                       | busca a mídia de uma mensagem no n8n                       |
| `crc/ia`, `crc/nota`              | pausa/retoma a IA num lead; anotações internas             |
| `admin/convidar-cliente`, `admin/provisionar-cliente`, `admin/equipe/permissoes`, `admin/templates/midia` | administração (service role) |
| `cadastro`, `convite/completar`, `recuperar-senha` | autocadastro, convite e recuperação de senha |

## Estrutura do código

```
src/
  app/            rotas (App Router) e API
  components/     telas (Painel*), formulários, menus, modais
  data/           dados de exemplo e catálogos fixos (ainda usados em partes)
  lib/
    supabase/     clientes do Supabase (navegador, servidor, admin)
    dados/        leitura do banco -> formato das telas
    acoes/        gravações (server actions)
    visaoGeral/, relatorios/   cálculo dos indicadores
    regua.ts      régua de 6 tentativas de ligação
    ...
  proxy.ts        barra quem não está logado (antigo middleware)
supabase/         migrations em SQL, rodadas à mão no SQL Editor
docs/             especificações, diário do n8n e PROGRESSO.md
```

> `src/data/` nasceu como dados fixos do protótipo. Boa parte das telas já lê
> do Supabase (`src/lib/dados/`); muitos componentes ainda importam de `src/data/`
> (tipos, catálogos e dados de exemplo) — o que é só tipo e o que é dado fixo está
> pendente de conferência em `docs/PROGRESSO.md`.

## Banco de dados (Supabase)

As migrations estão em `supabase/*.sql` e são **rodadas manualmente** no SQL
Editor, em ordem lógica (não há CLI de migrations configurada). Principais:
`perfis.sql` (base do login), `cadastro-de-clientes.sql`, `cerebro-ia.sql`,
`fila-de-tarefas.sql`, `agendamentos.sql`, `vendas.sql`, `pacientes.sql`,
`isolamento-*.sql` e `rls-chat-histories.sql` (isolamento entre clínicas). Os
`conferir-*.sql` são checagens de leitura, não alteram nada.

## Acesso (login)

O login é real, pelo Supabase.

1. Copie `.env.example` para `.env.local` e preencha as chaves do projeto.
2. No SQL Editor, rode `supabase/perfis.sql` (cria `profiles`).
3. Crie o usuário em **Authentication > Users > Add user**; depois preencha
   `nome` e `sobrenome` em `profiles`. Novos usuários entram por convite
   (`/convite/[token]`) ou cadastro.
4. Reinicie `npm run dev`.

Quem não está autenticado vai para `/login` via `src/proxy.ts`. As rotas
públicas (login, cadastro, convite, recuperação de senha, privacidade) estão
listadas nesse arquivo; qualquer tela nova já nasce protegida.

## Documentação

| Arquivo                                   | O que é                                                    |
| ----------------------------------------- | ---------------------------------------------------------- |
| `docs/PROGRESSO.md`                       | estado atual, pendências e diário das entregas             |
| `docs/documentacao-tecnica.md`            | documentação técnica                                       |
| `docs/especificacao-area-de-atendimento.md` / `docs/entrega-area-de-atendimento.md` | especificação e entrega do Atendimento |
| `docs/especificacao-cerebro-ia.md`        | especificação do cérebro da Helô                           |
| `docs/cerebro-ia-queries-e-prompt.md`     | diário do workflow n8n (queries, prompt, pendências)       |
| `Claude outputs/`                         | handoffs e payloads de teste do n8n                        |
