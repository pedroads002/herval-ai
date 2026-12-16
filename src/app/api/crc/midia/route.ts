import type { Autorizacao } from "@/lib/autorizacao";
import { carregarAutorizacao, ehHervalAdmin } from "@/lib/autorizacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseUrl } from "@/lib/supabase/config";

/**
 * O arquivo de uma mensagem de mídia — o áudio que o lead gravou, a foto que
 * ele mandou.
 *
 * Nada disso fica guardado aqui. O WhatsApp entrega as mídias por URLs
 * criptografadas, que não abrem no navegador e só a Evolution sabe decifrar;
 * copiar o arquivo para um armazenamento nosso criaria uma segunda versão do
 * mesmo áudio, com custo por gigabyte e liberdade para divergir da primeira.
 * Então o caminho é buscar na hora de exibir.
 *
 * É GET com parâmetros na URL, e não POST, porque quem consome isto é uma tag
 * `<img>` ou `<audio>` — elas só sabem fazer GET.
 *
 * **O navegador não diz qual arquivo quer.** Ele manda o id da mensagem e o do
 * lead; qual mídia buscar e de qual instância sai do banco, dentro do n8n. Os
 * dois ids precisam bater entre si: sem isso, um id de mensagem solto puxaria
 * a conversa de outra pessoa.
 *
 * **E não basta os ids baterem entre si.** Os dois são inteiros sequenciais, o
 * que torna qualquer par adivinhável por varredura — então, antes de qualquer
 * ida ao n8n, esta rota confere aqui no servidor de QUEM é a conversa: lê a
 * mensagem e o lead com a sessão de quem pediu e compara a operação do lead com
 * a operação da autorização do usuário. A Herval passa por ser Herval, não por
 * mandar um id a mais.
 *
 * Essa conferência não depende das políticas por operação, que ainda não
 * existem: ela compara papel, operação do usuário e operação do lead
 * explicitamente. Quando as políticas entrarem, viram uma segunda tranca sobre
 * a mesma porta — não o contrário.
 */

const URL_DO_N8N = process.env.N8N_MIDIA_URL ?? "";
const TOKEN_DO_N8N = process.env.N8N_ENVIO_TOKEN ?? "";
const CABECALHO_DO_TOKEN = process.env.N8N_ENVIO_HEADER ?? "x-helo-token";

/** Buscar e decifrar mídia é mais lento que mandar texto. */
const LIMITE_DE_ESPERA = 30_000;

/** Tipos que o navegador sabe tocar e que a conversa pode conter. */
const TIPOS_PERMITIDOS = /^(image|audio|video)\//;

/**
 * SVG é imagem para o navegador, mas aceita `<script>` dentro.
 *
 * Servido da nossa origem, um SVG com script executaria como se fosse código
 * do painel — com acesso à sessão de quem está atendendo. O WhatsApp não
 * costuma entregar imagem nesse formato, mas o tipo vem de fora e "não
 * costuma" não é uma defesa.
 */
const TIPOS_BARRADOS = /^image\/svg/;

/**
 * Mídia que o próprio painel guardou (a de Modelos e a dos templates da Helô):
 * o `midia_id` dela é o endereço público do nosso bucket, e não o id de uma
 * mensagem do WhatsApp. Só endereços COM este prefixo são lidos daqui: o campo é
 * texto e nunca vira "busque qualquer URL" (SSRF).
 */
const PREFIXO_DO_NOSSO_BUCKET = `${supabaseUrl}/storage/v1/object/public/clinicas-midia/`;

/**
 * A Vercel recusa resposta de função acima de 4,5 MB. Vídeo passa disso com
 * facilidade, então nada é devolvido em pedaço maior que isto: o navegador já
 * pede mídia por faixas (Range) e vai juntando os pedaços sozinho.
 */
const TAMANHO_MAXIMO_DA_RESPOSTA = 4_000_000;

/** Tipo pela extensão, quando o armazenamento devolve um tipo genérico. */
const TIPO_PELA_EXTENSAO: Record<string, string> = {
  ogg: "audio/ogg",
  opus: "audio/ogg",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  wav: "audio/wav",
  amr: "audio/amr",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  mov: "video/quicktime",
  "3gp": "video/3gpp",
  webm: "video/webm",
};

type ArquivoDeMidia = { bytes: Buffer; tipo: string };

/**
 * Guarda o arquivo já decifrado por um minuto, na memória desta instância.
 *
 * O navegador pede um vídeo em vários pedaços, e cada pedido recomeçaria o
 * caminho inteiro (n8n, R2, base64). A conferência de quem pode ver a mídia
 * acontece ANTES de qualquer leitura daqui, a cada pedido: o cache só poupa
 * trabalho, nunca autoriza.
 */
const GUARDADOS = new Map<string, ArquivoDeMidia & { vence: number }>();
const GUARDADOS_VALIDADE = 60_000;
const GUARDADOS_MAXIMO = 4;

function lerGuardado(chave: string): ArquivoDeMidia | null {
  const item = GUARDADOS.get(chave);
  if (!item) return null;
  if (item.vence < Date.now()) {
    GUARDADOS.delete(chave);
    return null;
  }
  return item;
}

function guardar(chave: string, arquivo: ArquivoDeMidia) {
  GUARDADOS.set(chave, { ...arquivo, vence: Date.now() + GUARDADOS_VALIDADE });
  while (GUARDADOS.size > GUARDADOS_MAXIMO) {
    const maisAntiga = GUARDADOS.keys().next().value;
    if (maisAntiga === undefined) break;
    GUARDADOS.delete(maisAntiga);
  }
}

function recusar(motivo: string, status: number) {
  return new Response(motivo, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

/**
 * De quem é esta conversa, e esta pessoa pode vê-la?
 *
 * Duas leituras com o cliente da SESSÃO — nunca privilegiado, nunca
 * `service_role`. A operação sai de `leads.clinica_id`, que é dado do servidor;
 * nada do que o navegador manda além dos dois ids participa da decisão.
 *
 * São duas consultas em vez de uma com junção embutida porque aqui o que
 * importa é cada condição ser legível e conferível por separado — e porque a
 * forma do objeto embutido depende do cache de relacionamentos do PostgREST,
 * que é uma dependência a mais para uma decisão de segurança.
 */
async function podeVerAMidia(
  autorizacao: Autorizacao,
  mensagemId: number,
  leadId: number,
): Promise<boolean> {
  const supabase = await criarClienteServidor();

  // Os dois ids têm que descrever a MESMA linha. O filtro por `lead_id` é o
  // que impede um id de mensagem solto de puxar a conversa de outra pessoa.
  const { data: mensagem, error: erroDaMensagem } = await supabase
    .from("mensagens")
    .select("id")
    .eq("id", mensagemId)
    .eq("lead_id", leadId)
    .maybeSingle();

  // Erro de leitura é negativa, não exceção — a mesma regra do
  // `carregarAutorizacao`: banco fora do ar não libera arquivo de paciente.
  if (erroDaMensagem || !mensagem) return false;

  const { data: lead, error: erroDoLead } = await supabase
    .from("leads")
    .select("clinica_id")
    .eq("id", leadId)
    .maybeSingle();

  if (erroDoLead || !lead) return false;

  // Acesso global da Herval. É o papel que decide, não um id vindo da tela.
  // `ehHervalAdmin` confere papel E autorização ativa: quem chama já barrou
  // quem não está autorizado, e a função não depende disso para estar certa.
  if (ehHervalAdmin(autorizacao)) return true;

  const operacaoDoLead =
    typeof lead.clinica_id === "number" ? lead.clinica_id : null;

  // Lead sem operação é exclusivo da Herval, e a Herval já saiu acima.
  if (operacaoDoLead === null) return false;

  // Cliente só vê a própria operação. O `null` aqui não deveria acontecer (o
  // CHECK do banco e o `carregarAutorizacao` já garantem que cliente tem
  // operação), e é justamente por isso que ele é recusado em vez de ignorado.
  if (autorizacao.operacaoId === null) return false;

  return autorizacao.operacaoId === operacaoDoLead;
}

/** O `midia_id` da mensagem, lido com a sessão de quem pediu (a RLS vale). */
async function lerMidiaId(
  mensagemId: number,
  leadId: number,
): Promise<string | null> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("mensagens")
    .select("midia_id")
    .eq("id", mensagemId)
    .eq("lead_id", leadId)
    .maybeSingle();
  const id = data?.midia_id;
  return typeof id === "string" && id !== "" ? id : null;
}

/** Lê do nosso bucket público uma mídia que o painel mesmo guardou. */
async function lerDoNossoArmazenamento(
  endereco: string,
): Promise<ArquivoDeMidia | null> {
  let alvo: URL;
  try {
    alvo = new URL(endereco);
  } catch {
    return null;
  }
  // `new URL` resolve "../": confere de novo, já normalizado.
  if (!alvo.href.startsWith(PREFIXO_DO_NOSSO_BUCKET)) return null;

  const resposta = await fetch(alvo, {
    redirect: "error",
    signal: AbortSignal.timeout(LIMITE_DE_ESPERA),
  }).catch(() => null);
  if (!resposta || !resposta.ok) return null;

  const bytes = Buffer.from(await resposta.arrayBuffer());
  const declarado = (resposta.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim();
  const extensao = alvo.pathname.split(".").pop()?.toLowerCase() ?? "";
  // O armazenamento pode devolver "application/octet-stream": nesse caso vale a
  // extensão, que é o que o painel gravou.
  const tipo = TIPOS_PERMITIDOS.test(declarado)
    ? declarado
    : (TIPO_PELA_EXTENSAO[extensao] ?? declarado);

  return { bytes, tipo };
}

/** Pede o arquivo ao n8n (R2 primeiro, Evolution se não estiver guardado). */
async function buscarNoN8n(
  mensagemId: number,
  leadId: number,
): Promise<{ erro: Response } | ArquivoDeMidia> {
  let resposta: Response;
  try {
    resposta = await fetch(URL_DO_N8N, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [CABECALHO_DO_TOKEN]: TOKEN_DO_N8N,
      },
      body: JSON.stringify({ mensagemId, leadId }),
      signal: AbortSignal.timeout(LIMITE_DE_ESPERA),
    });
  } catch {
    return { erro: recusar("Não deu para buscar o arquivo agora.", 502) };
  }

  if (!resposta.ok) {
    return {
      erro: recusar(`O serviço de mídia recusou (HTTP ${resposta.status}).`, 502),
    };
  }

  const resultado = (await resposta.json().catch(() => null)) as {
    achou?: boolean;
    motivo?: string;
    tipo?: string;
    base64?: string;
  } | null;

  if (!resultado?.achou || !resultado.base64) {
    // 404 e não 500: mídia que a Evolution já apagou é situação normal, não
    // defeito. A tela diz que o arquivo não está mais disponível.
    return {
      erro: recusar(resultado?.motivo ?? "Arquivo não disponível.", 404),
    };
  }

  // `Buffer.from` com base64 não lança: caractere inválido é ignorado em
  // silêncio. Quem barra conteúdo imprestável é o tamanho, logo abaixo.
  const bytes = Buffer.from(resultado.base64, "base64");
  if (bytes.length === 0) return { erro: recusar("Arquivo vazio.", 404) };

  return { bytes, tipo: (resultado.tipo ?? "").split(";")[0].trim() };
}

export async function GET(request: Request) {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) return recusar("Sessão expirada.", 401);

  // Sem linha em `autorizacoes`, com a linha desativada ou com papel que o
  // código não conhece, `autorizado` é falso. Ausência de autorização nunca é
  // permissão: quem não está cadastrado não abre mídia de ninguém, nem a da
  // própria conversa.
  if (!autorizacao.autorizado) {
    return recusar("Acesso não autorizado.", 403);
  }

  if (!URL_DO_N8N || !TOKEN_DO_N8N) {
    return recusar("A busca de mídia não está configurada neste ambiente.", 503);
  }

  const { searchParams } = new URL(request.url);
  const mensagemId = Number(searchParams.get("mensagemId"));
  const leadId = Number(searchParams.get("leadId"));

  if (!Number.isInteger(mensagemId) || mensagemId <= 0) {
    return recusar("Mensagem inválida.", 400);
  }
  if (!Number.isInteger(leadId) || leadId <= 0) {
    return recusar("Lead inválido.", 400);
  }

  if (!(await podeVerAMidia(autorizacao, mensagemId, leadId))) {
    // O MESMO 404 de mídia que a Evolution já apagou, de propósito. Mensagem
    // que não existe, mensagem de outro lead e conversa de outra operação
    // devolvem respostas indistinguíveis — é o que impede que a varredura dos
    // ids sirva para descobrir o que existe e de quem é.
    return recusar("Arquivo não disponível.", 404);
  }

  const chave = `${mensagemId}:${leadId}`;
  let arquivo = lerGuardado(chave);

  if (!arquivo) {
    const midiaId = await lerMidiaId(mensagemId, leadId);

    if (midiaId !== null && midiaId.startsWith(PREFIXO_DO_NOSSO_BUCKET)) {
      arquivo = await lerDoNossoArmazenamento(midiaId);
      if (!arquivo) return recusar("Arquivo não disponível.", 404);
    } else {
      const buscado = await buscarNoN8n(mensagemId, leadId);
      if ("erro" in buscado) return buscado.erro;
      arquivo = buscado;
    }

    // O tipo vem de fora. Sem esta conferência, um valor inesperado viraria o
    // content-type da nossa resposta — e o navegador trataria o conteúdo como
    // aquilo que o remetente mandasse dizer que era.
    if (!TIPOS_PERMITIDOS.test(arquivo.tipo) || TIPOS_BARRADOS.test(arquivo.tipo)) {
      return recusar("Tipo de arquivo não suportado.", 415);
    }

    guardar(chave, arquivo);
  }

  const { bytes, tipo } = arquivo;

  // Safari e a barra de progresso pedem o arquivo em pedaços (Range). Sem
  // responder 206, o áudio não toca no Safari e não dá para avançar.
  const cabecalhos: Record<string, string> = { "accept-ranges": "bytes" };
  let inicio = 0;
  let fim = bytes.length - 1;
  let parcial = false;

  const pedido = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (pedido && (pedido[1] !== "" || pedido[2] !== "")) {
    if (pedido[1] === "") {
      inicio = Math.max(0, bytes.length - Number(pedido[2]));
      fim = bytes.length - 1;
    } else {
      inicio = Number(pedido[1]);
      fim =
        pedido[2] === ""
          ? bytes.length - 1
          : Math.min(Number(pedido[2]), bytes.length - 1);
    }
    if (inicio > fim || inicio >= bytes.length) {
      return new Response(null, {
        status: 416,
        headers: { "content-range": `bytes */${bytes.length}` },
      });
    }
    parcial = true;
  }

  // Nunca acima do que a Vercel aceita numa resposta. Responder um pedaço
  // menor que o pedido é permitido pelo protocolo; o navegador pede o resto.
  if (fim - inicio + 1 > TAMANHO_MAXIMO_DA_RESPOSTA) {
    fim = inicio + TAMANHO_MAXIMO_DA_RESPOSTA - 1;
    parcial = true;
  }

  const corpo = bytes.subarray(inicio, fim + 1);
  if (parcial) {
    cabecalhos["content-range"] = `bytes ${inicio}-${fim}/${bytes.length}`;
  }

  return new Response(new Uint8Array(corpo), {
    status: parcial ? 206 : 200,
    headers: {
      ...cabecalhos,
      "content-type": tipo,
      "content-length": String(corpo.length),
      // Impede o navegador de adivinhar um tipo diferente do declarado, que
      // desfaria a conferência acima.
      "x-content-type-options": "nosniff",
      // Cache só no navegador de quem já está autenticado, e curto: a mídia
      // não muda, mas também não deve sobreviver ao fim do atendimento.
      "cache-control": "private, max-age=300",
    },
  });
}
