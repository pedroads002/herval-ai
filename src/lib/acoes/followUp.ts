"use server";

/**
 * As gravações dos textos de follow-up (régua de automação).
 *
 *   cadastrarMensagemFollowUp  entra uma bolha nova ao final de uma etapa (do
 *                              padrão ou de uma clínica). `ordem` é calculada
 *                              aqui, nunca recebida do cliente.
 *   editarMensagemFollowUp     o texto e a espera (`delay_segundos`) de uma bolha.
 *   excluirMensagemFollowUp    tira a bolha e fecha o buraco na numeração.
 *   moverMensagemFollowUp      sobe ou desce uma bolha dentro da etapa.
 *   personalizarFollowUp       copia o texto padrão de uma etapa (ou de todas)
 *                              para a clínica, como ponto de partida.
 *   voltarAoPadraoFollowUp     tira a sequência própria da clínica naquela
 *                              etapa: ela volta a usar o padrão.
 *
 * A numeração (`ordem`) precisa ser 1, 2, 3… sem buracos: o n8n decide que a
 * etapa terminou quando a `ordem` da bolha enviada é igual à quantidade de
 * bolhas. Com um buraco (1 e 3, por exemplo), o lead nunca passaria de etapa e
 * receberia a mesma sequência de novo. Por isso toda exclusão renumera.
 *
 * Áudio e imagem: os enviados pelo painel (`midia_url` é um endereço http do
 * bucket `clinicas-midia`) criam, trocam de arquivo e apagam como o texto, mas
 * só com `ENVIO_DE_ARQUIVO_NO_FOLLOW_UP` ligado (ver `data/followUp.ts`). Os
 * áudios antigos (`midia_url` é só o nome do arquivo no R2) continuam
 * intocáveis: nem apagar, nem voltar ao padrão numa etapa que tenha um, porque
 * a linha perderia o endereço dele.
 *
 * Só a equipe Herval grava: a checagem daqui dá a mensagem em português e a RLS
 * (`somente_herval`, `eh_herval_admin()`) é a tranca de verdade. O n8n lê esta
 * mesma tabela direto no SQL: mudou aqui, vale no próximo envio, sem publicar
 * nada lá. Estas ações não tocam no workflow.
 */

import { revalidatePath } from "next/cache";
import { carregarAutorizacao, ehHervalAdmin } from "@/lib/autorizacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { LISTA_DE_CLIENTES_DE_TESTE } from "@/lib/clientesDeTeste";
import {
  ENVIO_DE_ARQUIVO_NO_FOLLOW_UP,
  ETAPAS_DE_FOLLOW_UP,
  PASTA_DE_ARQUIVOS_FOLLOW_UP,
  type EtapaDeFollowUp,
  type MensagemFollowUp,
} from "@/data/followUp";
import { supabaseUrl } from "@/lib/supabase/config";
import type { ResultadoDoCadastro } from "@/lib/acoes/resultadoDoCadastro";

const LIMITE_TEXTO = 1200;
const ESPERA_MINIMA = 0;
const ESPERA_MAXIMA = 60;
/** Posição provisória para trocar duas bolhas de lugar sem bater no índice único. */
const ORDEM_PROVISORIA = 32000;

type ClienteDoServidor = Awaited<ReturnType<typeof criarClienteServidor>>;

function recusar(mensagem: string): ResultadoDoCadastro {
  return { ok: false, mensagem, envio: Date.now() };
}

function aceitar(
  mensagem: string,
  mensagemFollowUp?: MensagemFollowUp,
): ResultadoDoCadastro {
  return { ok: true, mensagem, envio: Date.now(), mensagemFollowUp };
}

async function exigirHerval(): Promise<
  { erro: string } | { supabase: ClienteDoServidor }
> {
  if (!supabaseConfigurado()) {
    return { erro: "O Supabase não está configurado neste ambiente." };
  }
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) {
    return { erro: "Sua sessão expirou. Entre de novo para gravar." };
  }
  if (!ehHervalAdmin(autorizacao)) {
    return { erro: "Só a equipe da Herval altera a régua de automação." };
  }
  return { supabase: await criarClienteServidor() };
}

function numero(formData: FormData, campo: string) {
  const n = Number(String(formData.get(campo) ?? "").trim());
  return Number.isInteger(n) && n > 0 ? n : null;
}

function etapaValida(valor: string): EtapaDeFollowUp | null {
  return (ETAPAS_DE_FOLLOW_UP as string[]).includes(valor)
    ? (valor as EtapaDeFollowUp)
    : null;
}

type DadosDaMensagem = { texto: string; delay_segundos: number };

function lerMensagem(formData: FormData): { erro: string } | DadosDaMensagem {
  const texto = String(formData.get("texto") ?? "").trim();
  const espera = Number(String(formData.get("delay_segundos") ?? "").trim());

  if (texto === "") return { erro: "Preencha o texto da mensagem." };
  if (texto.length > LIMITE_TEXTO) {
    return { erro: `O texto passou de ${LIMITE_TEXTO} caracteres.` };
  }
  if (
    !Number.isInteger(espera) ||
    espera < ESPERA_MINIMA ||
    espera > ESPERA_MAXIMA
  ) {
    return {
      erro: `A espera precisa ser um número inteiro entre ${ESPERA_MINIMA} e ${ESPERA_MAXIMA} segundos.`,
    };
  }

  return { texto, delay_segundos: espera };
}

/** Só aceita endereço de arquivo que a rota de envio do painel gerou. */
function prefixoDosArquivos() {
  return `${supabaseUrl}/storage/v1/object/public/clinicas-midia/${PASTA_DE_ARQUIVOS_FOLLOW_UP}/`;
}

type TipoComArquivo = "audio" | "imagem";

/** Lê tipo + endereço do arquivo; texto devolve `null` (sem arquivo). */
function lerArquivo(
  formData: FormData,
): { erro: string } | { tipo: "texto"; midia_url: null } | { tipo: TipoComArquivo; midia_url: string } {
  const tipo = String(formData.get("tipo") ?? "texto").trim();
  if (tipo === "texto" || tipo === "") return { tipo: "texto", midia_url: null };
  if (tipo !== "audio" && tipo !== "imagem") {
    return { erro: "Tipo de mensagem desconhecido." };
  }
  if (!ENVIO_DE_ARQUIVO_NO_FOLLOW_UP) {
    return { erro: "O envio de áudio e imagem na régua ainda não está ligado." };
  }
  const endereco = String(formData.get("midia_url") ?? "").trim();
  if (endereco === "") return { erro: "Envie o arquivo antes de salvar." };
  if (!endereco.startsWith(prefixoDosArquivos())) {
    return { erro: "O arquivo precisa ter sido enviado por esta tela." };
  }
  return { tipo, midia_url: endereco };
}

/** A clínica existe, está ativa e não é de teste? Nulo (padrão) sempre vale. */
async function conferirClinica(
  supabase: ClienteDoServidor,
  clinicaId: number | null,
): Promise<string | null> {
  if (clinicaId === null) return null;
  const { data, error } = await supabase
    .from("clinicas")
    .select("id, ativa")
    .eq("id", clinicaId)
    .not("id", "in", LISTA_DE_CLIENTES_DE_TESTE)
    .maybeSingle();
  if (error) return `Não deu para conferir a clínica: ${error.message}`;
  if (!data || data.ativa !== true) return "Escolha uma clínica ativa.";
  return null;
}

/** As bolhas de uma etapa (do padrão ou de uma clínica), em ordem. */
function bolhasDaEtapa(
  supabase: ClienteDoServidor,
  clinicaId: number | null,
  etapa: EtapaDeFollowUp,
) {
  const consulta = supabase
    .from("follow_up_mensagens")
    .select("id, ordem, tipo, texto, delay_segundos, midia_url")
    .eq("etapa", etapa)
    .order("ordem", { ascending: true });
  return clinicaId === null
    ? consulta.is("clinica_id", null)
    : consulta.eq("clinica_id", clinicaId);
}

/**
 * Renumera a etapa para 1, 2, 3… sem buracos. Só fecha vazios (a ordem relativa
 * não muda), então nenhuma bolha cai numa posição ocupada.
 */
async function renumerar(
  supabase: ClienteDoServidor,
  clinicaId: number | null,
  etapa: EtapaDeFollowUp,
): Promise<string | null> {
  const { data, error } = await bolhasDaEtapa(supabase, clinicaId, etapa);
  if (error) return error.message;
  const linhas = (data ?? []) as { id: number; ordem: number }[];
  for (let i = 0; i < linhas.length; i++) {
    if (linhas[i].ordem === i + 1) continue;
    const { error: erroAoMudar } = await supabase
      .from("follow_up_mensagens")
      .update({ ordem: i + 1 })
      .eq("id", linhas[i].id);
    if (erroAoMudar) return erroAoMudar.message;
  }
  return null;
}

type LinhaLida = {
  id: number;
  clinica_id: number | null;
  etapa: string;
  ordem: number;
  tipo: string | null;
  midia_url: string | null;
};

async function lerLinha(
  supabase: ClienteDoServidor,
  id: number,
): Promise<{ erro: string } | { linha: LinhaLida; etapa: EtapaDeFollowUp }> {
  const { data, error } = await supabase
    .from("follow_up_mensagens")
    .select("id, clinica_id, etapa, ordem, tipo, midia_url")
    .eq("id", id)
    .maybeSingle();
  if (error) return { erro: `Não deu para ler a mensagem: ${error.message}` };
  if (!data) return { erro: "Essa mensagem não existe mais. Recarregue a tela." };
  const etapa = etapaValida(String(data.etapa));
  if (!etapa) return { erro: "Etapa desconhecida." };
  return { linha: data as LinhaLida, etapa };
}

export async function cadastrarMensagemFollowUp(
  _anterior: ResultadoDoCadastro,
  formData: FormData,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);
  const { supabase } = sessao;

  const etapa = etapaValida(String(formData.get("etapa") ?? "").trim());
  if (!etapa) return recusar("Não deu para saber a etapa desta mensagem.");

  const clinicaId = numero(formData, "clinica");
  const erroDaClinica = await conferirClinica(supabase, clinicaId);
  if (erroDaClinica !== null) return recusar(erroDaClinica);

  const dados = lerMensagem(formData);
  if ("erro" in dados) return recusar(dados.erro);
  const arquivo = lerArquivo(formData);
  if ("erro" in arquivo) return recusar(arquivo.erro);

  const { data: existentes, error: erroDeLeitura } = await bolhasDaEtapa(
    supabase,
    clinicaId,
    etapa,
  );
  if (erroDeLeitura) {
    return recusar(`Não deu para calcular a ordem: ${erroDeLeitura.message}`);
  }
  const maior = Math.max(
    0,
    ...((existentes ?? []) as { ordem: number }[]).map((m) => m.ordem),
  );

  const { data, error } = await supabase
    .from("follow_up_mensagens")
    .insert({
      clinica_id: clinicaId,
      etapa,
      ordem: maior + 1,
      ...dados,
      ...arquivo,
    })
    .select("id, etapa, ordem, delay_segundos, texto, tipo, midia_url")
    .single();

  if (error) {
    if (error.code === "23505") {
      return recusar(
        "Outra pessoa acabou de mexer nesta etapa. Recarregue a tela e tente de novo.",
      );
    }
    return recusar(`Não deu para cadastrar: ${error.message}`);
  }

  revalidatePath("/regua-automacao");
  return aceitar("Mensagem adicionada.", {
    id: data.id,
    etapa,
    ordem: data.ordem,
    texto: data.texto,
    delaySegundos: data.delay_segundos,
    tipo: arquivo.tipo,
    midiaUrl: arquivo.midia_url,
  });
}

export async function editarMensagemFollowUp(
  _anterior: ResultadoDoCadastro,
  formData: FormData,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);

  const id = numero(formData, "id");
  if (id === null) return recusar("Não deu para saber qual mensagem editar.");

  const dados = lerMensagem(formData);
  if ("erro" in dados) return recusar(dados.erro);

  // Trocar o arquivo só vale para mensagem cujo arquivo veio do painel; o tipo
  // da mensagem nunca muda aqui (texto continua texto, áudio continua áudio).
  const novoEndereco = String(formData.get("midia_url") ?? "").trim();
  let troca: { midia_url: string } | Record<string, never> = {};
  if (novoEndereco !== "") {
    if (!ENVIO_DE_ARQUIVO_NO_FOLLOW_UP) {
      return recusar("O envio de áudio e imagem na régua ainda não está ligado.");
    }
    if (!novoEndereco.startsWith(prefixoDosArquivos())) {
      return recusar("O arquivo precisa ter sido enviado por esta tela.");
    }
    const lida = await lerLinha(sessao.supabase, id);
    if ("erro" in lida) return recusar(lida.erro);
    if (!lida.linha.tipo || lida.linha.tipo === "texto") {
      return recusar("Esta mensagem é só texto e não leva arquivo.");
    }
    if (!lida.linha.midia_url?.startsWith("http")) {
      return recusar("O arquivo desta mensagem não pode ser trocado por aqui.");
    }
    troca = { midia_url: novoEndereco };
  }

  const { data, error } = await sessao.supabase
    .from("follow_up_mensagens")
    .update({ ...dados, ...troca })
    .eq("id", id)
    .select("id");

  if (error) return recusar(`Não deu para salvar: ${error.message}`);
  if (!data || data.length === 0) {
    return recusar("Essa mensagem não existe mais. Recarregue a tela.");
  }

  revalidatePath("/regua-automacao");
  return aceitar("Alterações salvas.");
}

export async function excluirMensagemFollowUp(
  _anterior: ResultadoDoCadastro,
  formData: FormData,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);
  const { supabase } = sessao;

  const id = numero(formData, "id");
  if (id === null) return recusar("Não deu para saber qual mensagem excluir.");

  const lida = await lerLinha(supabase, id);
  if ("erro" in lida) return recusar(lida.erro);

  if (
    lida.linha.tipo &&
    lida.linha.tipo !== "texto" &&
    !lida.linha.midia_url?.startsWith("http")
  ) {
    return recusar(
      "Este áudio é um arquivo antigo, guardado fora do painel: apagar a mensagem perderia o endereço dele. Fale com a equipe técnica para removê-lo.",
    );
  }

  const { error } = await supabase
    .from("follow_up_mensagens")
    .delete()
    .eq("id", id);
  if (error) return recusar(`Não deu para excluir: ${error.message}`);

  const erroAoRenumerar = await renumerar(
    supabase,
    lida.linha.clinica_id,
    lida.etapa,
  );
  if (erroAoRenumerar !== null) {
    return recusar(
      `A mensagem saiu, mas a numeração da etapa não fechou (${erroAoRenumerar}). Recarregue a tela e confira a ordem.`,
    );
  }

  revalidatePath("/regua-automacao");
  return aceitar("Mensagem excluída.");
}

export async function moverMensagemFollowUp(
  id: number,
  direcao: "subir" | "descer",
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);
  const { supabase } = sessao;

  if (!Number.isInteger(id) || id <= 0) {
    return recusar("Não deu para saber qual mensagem mover.");
  }
  const lida = await lerLinha(supabase, id);
  if ("erro" in lida) return recusar(lida.erro);

  const { data, error } = await bolhasDaEtapa(
    supabase,
    lida.linha.clinica_id,
    lida.etapa,
  );
  if (error) return recusar(`Não deu para ler a etapa: ${error.message}`);
  const linhas = (data ?? []) as { id: number; ordem: number }[];
  const posicao = linhas.findIndex((l) => l.id === id);
  const vizinha = linhas[direcao === "subir" ? posicao - 1 : posicao + 1];
  if (posicao < 0 || !vizinha) return aceitar("Já está no limite.");

  const atual = linhas[posicao];
  // Troca em três passos: a bolha vai para uma posição vazia, a vizinha ocupa a
  // dela e só então a primeira assume a da vizinha. Trocar direto bateria no
  // índice único (clinica, etapa, ordem).
  const passos: { id: number; ordem: number }[] = [
    { id: atual.id, ordem: ORDEM_PROVISORIA },
    { id: vizinha.id, ordem: atual.ordem },
    { id: atual.id, ordem: vizinha.ordem },
  ];
  for (const passo of passos) {
    const { error: erroAoMudar } = await supabase
      .from("follow_up_mensagens")
      .update({ ordem: passo.ordem })
      .eq("id", passo.id);
    if (erroAoMudar) {
      await renumerar(supabase, lida.linha.clinica_id, lida.etapa);
      return recusar(`Não deu para mover: ${erroAoMudar.message}`);
    }
  }

  revalidatePath("/regua-automacao");
  return aceitar("Ordem alterada.");
}

/**
 * Copia o texto padrão para a clínica, nas etapas em que ela ainda não tem
 * sequência própria. Etapa que a clínica já personalizou não é tocada.
 */
export async function personalizarFollowUp(
  clinicaId: number,
  etapa: EtapaDeFollowUp | "todas",
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);
  const { supabase } = sessao;

  if (!Number.isInteger(clinicaId) || clinicaId <= 0) {
    return recusar("Escolha uma clínica para personalizar.");
  }
  const erroDaClinica = await conferirClinica(supabase, clinicaId);
  if (erroDaClinica !== null) return recusar(erroDaClinica);

  const etapas =
    etapa === "todas"
      ? ETAPAS_DE_FOLLOW_UP
      : etapaValida(etapa)
        ? [etapa]
        : [];
  if (etapas.length === 0) return recusar("Etapa desconhecida.");

  let copiadas = 0;
  for (const alvo of etapas) {
    const { data: dela, error: erroDela } = await bolhasDaEtapa(
      supabase,
      clinicaId,
      alvo,
    );
    if (erroDela) return recusar(`Não deu para ler a clínica: ${erroDela.message}`);
    if ((dela ?? []).length > 0) continue;

    const { data: padrao, error: erroDoPadrao } = await bolhasDaEtapa(
      supabase,
      null,
      alvo,
    );
    if (erroDoPadrao) {
      return recusar(`Não deu para ler o padrão: ${erroDoPadrao.message}`);
    }
    const linhas = (padrao ?? []) as {
      ordem: number;
      tipo: string | null;
      texto: string;
      delay_segundos: number;
      midia_url: string | null;
    }[];
    if (linhas.length === 0) continue;

    const { error } = await supabase.from("follow_up_mensagens").insert(
      linhas.map((l, i) => ({
        clinica_id: clinicaId,
        etapa: alvo,
        ordem: i + 1,
        tipo: l.tipo ?? "texto",
        texto: l.texto,
        delay_segundos: l.delay_segundos,
        midia_url: l.midia_url,
      })),
    );
    if (error) {
      return recusar(`Não deu para personalizar ${alvo}: ${error.message}`);
    }
    copiadas += 1;
  }

  revalidatePath("/regua-automacao");
  return aceitar(
    copiadas === 0
      ? "Nada a copiar: a clínica já tem sequência própria nessas etapas."
      : copiadas === 1
        ? "Etapa personalizada. Edite os textos da clínica."
        : `${copiadas} etapas personalizadas. Edite os textos da clínica.`,
  );
}

/** Tira a sequência própria da clínica nessa etapa: volta a valer o padrão. */
export async function voltarAoPadraoFollowUp(
  clinicaId: number,
  etapa: EtapaDeFollowUp,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);
  const { supabase } = sessao;

  if (!Number.isInteger(clinicaId) || clinicaId <= 0) {
    return recusar("Escolha uma clínica.");
  }
  const alvo = etapaValida(etapa);
  if (!alvo) return recusar("Etapa desconhecida.");
  const erroDaClinica = await conferirClinica(supabase, clinicaId);
  if (erroDaClinica !== null) return recusar(erroDaClinica);

  const { data, error } = await bolhasDaEtapa(supabase, clinicaId, alvo);
  if (error) return recusar(`Não deu para ler a etapa: ${error.message}`);
  const linhas = (data ?? []) as {
    id: number;
    tipo: string | null;
    midia_url: string | null;
  }[];
  if (linhas.length === 0) return aceitar("Essa etapa já usa o padrão.");

  if (
    linhas.some(
      (l) => l.tipo && l.tipo !== "texto" && !l.midia_url?.startsWith("http"),
    )
  ) {
    return recusar(
      "Esta etapa tem áudio antigo, guardado fora do painel. Voltar ao padrão apagaria o endereço do arquivo; fale com a equipe técnica.",
    );
  }

  const { error: erroAoApagar } = await supabase
    .from("follow_up_mensagens")
    .delete()
    .in(
      "id",
      linhas.map((l) => l.id),
    );
  if (erroAoApagar) {
    return recusar(`Não deu para voltar ao padrão: ${erroAoApagar.message}`);
  }

  revalidatePath("/regua-automacao");
  return aceitar("Voltou a usar o padrão.");
}
