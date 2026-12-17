import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";

/**
 * Cookie que guarda qual clínica vinculada o `colaborador_crc` está vendo
 * agora. Só tem efeito depois de validado no backend contra
 * `colaborador_clinicas` (ver `carregarAutorizacao`) — nunca é autorização
 * por si só, é só a preferência de qual das clínicas já autorizadas mostrar.
 */
export const COOKIE_CLINICA_SELECIONADA = "colaborador_clinica_selecionada";

/**
 * Quem é a pessoa logada dentro do negócio, e de qual operação.
 *
 * Isto é uma camada NOVA, ao lado do que já existe. O `exigirSessao()` das
 * ações de servidor e o `carregarPerfil()` do cabeçalho continuam intactos e
 * continuam decidindo o que decidem hoje — nenhuma tela chama este arquivo
 * ainda. A integração acontece por fase, nas próximas etapas, e não de uma vez.
 *
 * A fonte é sempre a tabela `public.autorizacoes`, lida no servidor com a
 * sessão do próprio usuário. Nunca o navegador, nunca o `user_metadata` (que o
 * usuário pode editar), nunca a URL. Papel e operação que chegam da tela são
 * pedido, não prova.
 */

/**
 * Os três papéis. Os nomes em maiúscula são o vocabulário do projeto; o valor
 * minúsculo é o que está guardado no banco, na mesma forma de
 * `clinicas.tipo_operacao`.
 */
export const PAPEIS = {
  HERVAL_ADMIN: "herval_admin",
  CLIENTE_ADMIN: "cliente_admin",
  CLIENTE_OPERACIONAL: "cliente_operacional",
  /**
   * Colaborador interno da Herval Marketing (CRC) — identidade global, como
   * `herval_admin` (nunca tem `clinica_id` próprio em `autorizacoes`), mas
   * sem nenhuma das permissões administrativas da Herval. As clínicas que ele
   * atende vêm de `colaborador_clinicas`, nunca desta tabela.
   */
  COLABORADOR_CRC: "colaborador_crc",
} as const;

export type Papel = (typeof PAPEIS)[keyof typeof PAPEIS];

/**
 * As quatro telas opcionais do cliente — todas, menos Visão Geral, que todo
 * cliente sempre vê. É sobre estas quatro que o `cliente_admin` decide, por
 * colaborador, em Equipe.
 */
export const TELAS_CONTROLAVEIS = {
  FUNIL: "funil",
  ATENDIMENTO: "atendimento",
  RELATORIOS: "relatorios",
  AGENDA: "agenda",
  // Entrou depois das quatro primeiras, como seção à parte: a lista de
  // pacientes da clínica, com edição, importação e exclusão.
  PACIENTES: "pacientes",
} as const;

export type TelaControlavel =
  (typeof TELAS_CONTROLAVEIS)[keyof typeof TELAS_CONTROLAVEIS];

const TODAS_AS_TELAS_CONTROLAVEIS: readonly TelaControlavel[] =
  Object.values(TELAS_CONTROLAVEIS);

function ehTelaConhecida(valor: unknown): valor is TelaControlavel {
  return (TODAS_AS_TELAS_CONTROLAVEIS as readonly unknown[]).includes(valor);
}

/**
 * Lê `telas_permitidas` do banco sem confiar no formato. `null`/qualquer
 * coisa que não seja vetor volta `null` ("sem restrição"); um vetor some com
 * o que não for uma das quatro telas conhecidas, em vez de propagar lixo para
 * dentro de `Autorizacao`.
 */
function telasPermitidasValidas(bruto: unknown): TelaControlavel[] | null {
  if (!Array.isArray(bruto)) return null;
  return bruto.filter(ehTelaConhecida);
}

export type Autorizacao = {
  usuarioId: string;
  nome: string;
  /** `null` quando não existe autorização, ou quando ela está desativada. */
  papel: Papel | null;
  /** Sempre `null` para a Herval: acesso global não é vínculo com clínica. */
  operacaoId: number | null;
  /**
   * O resumo em que as próximas fases vão se apoiar. Falso é o padrão: sem
   * linha, com linha desativada, com papel desconhecido ou com erro de
   * leitura, a resposta é "não autorizado" — nunca "administrador".
   */
  autorizado: boolean;
  /**
   * Só tem efeito para `cliente_operacional` — ver `telaPermitidaParaColaborador`.
   * `null` é "sem restrição configurada" (vê as quatro telas opcionais, igual
   * a hoje); vetor vazio é "nenhuma delas", de propósito.
   */
  telasPermitidas: TelaControlavel[] | null;
  /**
   * Só tem valor para `colaborador_crc`: as clínicas com vínculo ativo em
   * `colaborador_clinicas`. `null` para os outros três papéis (a pergunta não
   * se aplica a eles) — nunca confundir com "vinculado a zero clínicas"
   * (vetor vazio, que é um estado real e vem com tela própria).
   */
  clinicasVinculadas: { id: number; nome: string }[] | null;
};

function ehPapelConhecido(valor: unknown): valor is Papel {
  return (Object.values(PAPEIS) as unknown[]).includes(valor);
}

/**
 * O usuário logado sem nenhuma autorização. Existe para que o caminho de
 * negativa seja um só, escrito uma vez, e não uma montagem de objeto repetida
 * em cada saída de erro — onde um campo esquecido viraria um privilégio.
 */
function semAutorizacao(usuarioId: string, nome: string): Autorizacao {
  return {
    usuarioId,
    nome,
    papel: null,
    operacaoId: null,
    autorizado: false,
    telasPermitidas: null,
    clinicasVinculadas: null,
  };
}

/**
 * Resolve o contexto de autorização da sessão atual.
 *
 * Devolve `null` apenas quando não há sessão nenhuma (ou o Supabase não está
 * configurado) — ou seja, quando a pergunta "quem é" não tem sujeito. Usuário
 * logado sem autorização devolve objeto com `autorizado: false`, porque é uma
 * resposta diferente de "não tem ninguém aqui".
 *
 * Não chama `carregarPerfil()` de propósito: precisa do id cru do usuário e de
 * uma só ida ao `getUser()`.
 */
async function carregarAutorizacaoDaSessao(): Promise<Autorizacao | null> {
  if (!supabaseConfigurado()) return null;

  const supabase = await criarClienteServidor();

  const user = await supabase.auth
    .getUser()
    .then(({ data }) => data.user)
    .catch(() => null);

  if (!user) return null;

  const { data: perfil } = await supabase
    .from("profiles")
    .select("nome, sobrenome")
    .eq("id", user.id)
    .maybeSingle();

  const nome =
    [perfil?.nome, perfil?.sobrenome].filter(Boolean).join(" ").trim() ||
    user.email ||
    "";

  // O filtro por `usuario_id` é redundante com a política da tabela, e é
  // assim que tem que ser: se um dia a política mudar, o código continua
  // pedindo só a própria linha.
  const { data: registro, error } = await supabase
    .from("autorizacoes")
    .select("papel, clinica_id, ativo, telas_permitidas")
    .eq("usuario_id", user.id)
    .maybeSingle();

  // Erro de leitura é negativa, não exceção: a tela não deve quebrar, e o
  // usuário não deve ser promovido por um banco fora do ar.
  if (error || !registro) return semAutorizacao(user.id, nome);

  if (!registro.ativo) return semAutorizacao(user.id, nome);
  if (!ehPapelConhecido(registro.papel)) return semAutorizacao(user.id, nome);

  // A coerência entre papel e operação é garantida por CHECK no banco. A
  // conferência aqui é a segunda tranca, para o caso de alguém escrever a
  // linha por um caminho que o CHECK não cubra no futuro.
  const operacaoId =
    typeof registro.clinica_id === "number" ? registro.clinica_id : null;

  const telasPermitidas = telasPermitidasValidas(registro.telas_permitidas);

  if (registro.papel === PAPEIS.HERVAL_ADMIN) {
    if (operacaoId !== null) return semAutorizacao(user.id, nome);
    return {
      usuarioId: user.id,
      nome,
      papel: PAPEIS.HERVAL_ADMIN,
      operacaoId: null,
      autorizado: true,
      telasPermitidas,
      clinicasVinculadas: null,
    };
  }

  if (registro.papel === PAPEIS.COLABORADOR_CRC) {
    // Defesa extra: o CHECK de `autorizacoes` já garante clinica_id null
    // para este papel, igual a `herval_admin`.
    if (operacaoId !== null) return semAutorizacao(user.id, nome);

    const { data: vinculos } = await supabase
      .from("colaborador_clinicas")
      .select("clinica_id, clinicas(id, nome)")
      .eq("usuario_id", user.id)
      .eq("status", "ativo");

    const clinicasVinculadas = (vinculos ?? [])
      .map((linha) => {
        const clinica = Array.isArray(linha.clinicas)
          ? linha.clinicas[0]
          : linha.clinicas;
        if (!clinica || typeof clinica.id !== "number") return null;
        return { id: clinica.id, nome: clinica.nome ?? "" };
      })
      .filter((c): c is { id: number; nome: string } => c !== null);

    const idsVinculados = new Set(clinicasVinculadas.map((c) => c.id));

    // A clínica selecionada é só uma preferência de qual mostrar — a
    // autorização de verdade é o vínculo ativo em `colaborador_clinicas`,
    // conferido de novo aqui, nunca o que o cookie diz por si só.
    const cookieSelecionada = (await cookies()).get(
      COOKIE_CLINICA_SELECIONADA,
    )?.value;
    const selecionadaNumero = Number(cookieSelecionada);
    const operacaoSelecionada =
      cookieSelecionada !== undefined &&
      Number.isInteger(selecionadaNumero) &&
      idsVinculados.has(selecionadaNumero)
        ? selecionadaNumero
        : null;

    return {
      usuarioId: user.id,
      nome,
      papel: PAPEIS.COLABORADOR_CRC,
      operacaoId: operacaoSelecionada,
      autorizado: true,
      telasPermitidas,
      clinicasVinculadas,
    };
  }

  if (operacaoId === null) return semAutorizacao(user.id, nome);

  return {
    usuarioId: user.id,
    nome,
    papel: registro.papel,
    operacaoId,
    autorizado: true,
    telasPermitidas,
    clinicasVinculadas: null,
  };
}

/**
 * Mesma função, memorizada POR REQUISIÇÃO (React `cache`). Uma tela chama
 * `carregarAutorizacao()` várias vezes (layout, página, tranca de papel, ações),
 * e cada chamada custava de 3 a 4 idas ao Supabase (sessão, perfil, autorização,
 * vínculos). Agora a primeira calcula e as outras da mesma requisição reutilizam.
 * O resultado nunca atravessa requisições: a cada clique é recalculado.
 */
export const carregarAutorizacao = cache(carregarAutorizacaoDaSessao);

/** Acesso global da Herval. */
export function ehHervalAdmin(autorizacao: Autorizacao | null): boolean {
  return (
    autorizacao?.autorizado === true &&
    autorizacao.papel === PAPEIS.HERVAL_ADMIN
  );
}

/** Colaborador interno da Herval (CRC), de qualquer clínica vinculada. */
export function ehColaboradorCrc(autorizacao: Autorizacao | null): boolean {
  return (
    autorizacao?.autorizado === true &&
    autorizacao.papel === PAPEIS.COLABORADOR_CRC
  );
}

/** Usuário de cliente, de qualquer um dos dois papéis. */
export function ehCliente(autorizacao: Autorizacao | null): boolean {
  if (autorizacao?.autorizado !== true) return false;
  return (
    autorizacao.papel === PAPEIS.CLIENTE_ADMIN ||
    autorizacao.papel === PAPEIS.CLIENTE_OPERACIONAL
  );
}

/**
 * A operação que o usuário pode ver, quando ele é de cliente.
 *
 * `null` para a Herval (vê todas) e `null` para quem não tem autorização (não
 * vê nenhuma) — são respostas diferentes com o mesmo valor, e por isso quem
 * chamar precisa olhar o papel antes de usar este número como filtro. É
 * exatamente a confusão que as próximas fases têm que evitar.
 */
export function operacaoDoUsuario(
  autorizacao: Autorizacao | null,
): number | null {
  if (!autorizacao || !ehCliente(autorizacao)) return null;
  return autorizacao.operacaoId;
}

/**
 * Cliente OU `colaborador_crc`: alguém que opera dentro de UMA clínica por
 * vez, nunca o seletor de "todas as clínicas" que a Herval usa. Existe para
 * as telas que hoje só perguntavam `ehCliente(...)` para decidir entre "é a
 * própria clínica, sem seletor" e "é a Herval, com seletor de todas" — o
 * colaborador_crc precisa cair no primeiro ramo, não no segundo.
 */
export function ehOperacaoUnica(autorizacao: Autorizacao | null): boolean {
  return ehCliente(autorizacao) || ehColaboradorCrc(autorizacao);
}

/**
 * A clínica ativa de quem opera dentro de uma única clínica — a própria,
 * para cliente, ou a que o `colaborador_crc` escolheu no seletor do
 * cabeçalho (já validada contra o vínculo ativo em `carregarAutorizacao`).
 *
 * `null` tem dois sentidos diferentes aqui, do mesmo jeito que em
 * `operacaoDoUsuario`: "não se aplica" (Herval, ou quem não tem autorização)
 * e "se aplica, mas não há nenhuma clínica escolhida ainda" (colaborador_crc
 * sem seleção, ou sem nenhum vínculo ativo) — quem chamar precisa tratar os
 * dois como "sem filtro para aplicar agora", nunca como "mostra tudo".
 */
export function operacaoAtivaDoUsuario(
  autorizacao: Autorizacao | null,
): number | null {
  if (!autorizacao || !ehOperacaoUnica(autorizacao)) return null;
  return autorizacao.operacaoId;
}

/**
 * Se um colaborador (`cliente_operacional`) pode abrir uma das quatro telas
 * opcionais — Leads, Conversas, Relatórios ou Agenda.
 *
 * Só restringe quem é colaborador. `herval_admin` e `cliente_admin` sempre
 * passam: a permissão granular é o que o ADMIN DA CLÍNICA libera para quem
 * ele mesmo convidou, não algo que a Herval ou o próprio admin precisem pedir
 * para ver a própria operação.
 *
 * `telasPermitidas === null` é "sem restrição configurada" — o padrão de todo
 * colaborador até o `cliente_admin` abrir Equipe e mexer nisso.
 */
export function telaPermitidaParaColaborador(
  autorizacao: Autorizacao | null,
  tela: TelaControlavel,
): boolean {
  if (autorizacao?.autorizado !== true) return false;
  if (autorizacao.papel !== PAPEIS.CLIENTE_OPERACIONAL) return true;
  if (autorizacao.telasPermitidas === null) return true;
  return autorizacao.telasPermitidas.includes(tela);
}

/**
 * A tranca de cada uma das quatro telas opcionais do cliente — Leads
 * (`/funil`), Conversas (`/atendimento`), Relatórios e Agenda.
 *
 * Visão Geral não entra aqui: é a única tela que todo cliente sempre vê, do
 * mesmo jeito que Equipe nunca entrou em `exigirClienteAdmin`. Chamada na
 * primeira linha de cada uma das quatro páginas — o menu já escondia o link
 * de quem não tinha a tela liberada, mas o menu não impede ninguém de digitar
 * o endereço direto.
 *
 * Sem sessão, cai no login; com sessão mas sem a tela liberada (ou sem
 * autorização nenhuma), cai na Visão Geral — mesmo padrão de
 * `exigirHervalAdmin` e `exigirClienteAdmin`.
 *
 * Recebe a autorização já carregada quando a página tiver chamado
 * `carregarAutorizacao()` por outro motivo (ex.: decidir o texto do seletor),
 * para não dobrar a ida ao banco; carrega sozinha quando a página não tinha
 * motivo próprio para isso.
 */
export async function exigirTela(
  tela: TelaControlavel,
  autorizacaoJaCarregada?: Autorizacao | null,
): Promise<Autorizacao> {
  const autorizacao =
    autorizacaoJaCarregada !== undefined
      ? autorizacaoJaCarregada
      : await carregarAutorizacao();

  if (!autorizacao) redirect("/login");
  if (!telaPermitidaParaColaborador(autorizacao, tela)) {
    redirect("/visao-geral");
  }

  return autorizacao;
}

/**
 * A tranca das telas exclusivas da Herval (Clientes, Procedimentos, Estratégia do Cliente, Quebra de Objeções, Régua de
 * Automação, Integrações, Teste da IA).
 *
 * Templates de WhatsApp saiu desta lista: aquele endereço passou a mostrar
 * duas telas, a da agência (que grava) e a do cliente (que só mostra), e por
 * isso decide o papel por conta própria, com `ehHervalAdmin` e `ehCliente`,
 * em vez de chamar esta função. Ver a página de `/templates-whatsapp`.
 *
 * Chamada na primeira linha de cada uma dessas páginas — o menu já escondia o
 * link para quem é cliente, mas o menu não impede ninguém de digitar o
 * endereço direto. Sem sessão, cai no login; com sessão mas sem ser da Herval
 * (cliente ou autorização nenhuma), cai na Visão Geral, que é o que a conta
 * dela sabe abrir.
 *
 * Devolve a autorização só para a página não precisar carregá-la de novo
 * quando também precisar do nome ou do id de quem está logado.
 */
export async function exigirHervalAdmin(): Promise<Autorizacao> {
  const autorizacao = await carregarAutorizacao();

  if (!autorizacao) redirect("/login");
  if (!ehHervalAdmin(autorizacao)) redirect("/visao-geral");

  return autorizacao;
}

/**
 * A tranca da Equipe — a única tela que o próprio cliente usa para conceder
 * acesso a mais gente da clínica dele, e para decidir, por colaborador,
 * quais das quatro telas opcionais ele vê.
 *
 * Só `cliente_admin` entra: `cliente_operacional` já é quem foi convidado por
 * alguém, não quem convida ou configura, e a Herval administra o acesso das
 * clínicas por `Clientes` (`exigirHervalAdmin`), não por aqui. Sem sessão, cai
 * no login; com sessão mas sem ser `cliente_admin`, cai na Visão Geral — mesmo
 * padrão de `exigirHervalAdmin`, só que para o papel oposto.
 */
export async function exigirClienteAdmin(): Promise<Autorizacao> {
  const autorizacao = await carregarAutorizacao();

  if (!autorizacao) redirect("/login");
  if (!autorizacao.autorizado || autorizacao.papel !== PAPEIS.CLIENTE_ADMIN) {
    redirect("/visao-geral");
  }

  return autorizacao;
}
