"use server";

/**
 * As gravações da memória da Helô. Todas conferem, no servidor, que a sessão
 * é de um aprovador (`aprovaMemoriaHelo`) ANTES de gravar, e usam a sessão do
 * próprio usuário: a RLS (`public.aprova_memoria_helo()`) é a segunda tranca.
 * `update` barrado por RLS volta sem erro e com zero linhas, por isso cada
 * gravação pede a linha de volta e recusa quando ela não vem.
 *
 * Nada é apagado: o que sai de uso vira `arquivada`. Quem aprova fica
 * registrado em `aprovado_por`/`aprovado_em`, com o nome da sessão — nunca um
 * texto vindo da tela.
 */
import { revalidatePath } from "next/cache";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { carregarAutorizacao, ehHervalAdmin } from "@/lib/autorizacao";
import { TIPOS_DE_MEMORIA, type ItemDeMemoria } from "@/data/heloMemoria";

export type ResultadoDaMemoria = {
  ok: boolean;
  mensagem: string;
  item?: ItemDeMemoria;
};

const LIMITE_TITULO = 140;
const LIMITE_TEXTO = 700;
const LIMITE_EXEMPLO = 500;
const CAMPOS =
  "id, clinica_id, tipo, titulo, texto, exemplo, status, origem, aprovado_por, aprovado_em, criado_em";

function recusar(mensagem: string): ResultadoDaMemoria {
  return { ok: false, mensagem };
}

async function exigirAprovador() {
  if (!supabaseConfigurado()) return { erro: "O Supabase não está configurado neste ambiente." };
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) return { erro: "Sua sessão expirou. Entre de novo para gravar." };
  if (!ehHervalAdmin(autorizacao) || !autorizacao.aprovaMemoriaHelo) {
    return { erro: "Sua conta não tem permissão para aprovar a memória da Helô." };
  }
  return { autorizacao, supabase: await criarClienteServidor() };
}

function numero(formData: FormData, campo: string) {
  const n = Number(String(formData.get(campo) ?? "").trim());
  return Number.isInteger(n) && n > 0 ? n : null;
}

function lerCampos(formData: FormData) {
  const tipo = String(formData.get("tipo") ?? "");
  const titulo = String(formData.get("titulo") ?? "").trim();
  const texto = String(formData.get("texto") ?? "").trim();
  const exemplo = String(formData.get("exemplo") ?? "").trim();
  const bruto = String(formData.get("clinica_id") ?? "").trim();
  const clinicaId = bruto === "" ? null : numero(formData, "clinica_id");

  if (!TIPOS_DE_MEMORIA.some((t) => t.valor === tipo)) return { erro: "Escolha o tipo." };
  if (bruto !== "" && clinicaId === null) return { erro: "Clínica inválida." };
  if (!titulo || !texto) return { erro: "Preencha o título e o texto." };
  if (titulo.length > LIMITE_TITULO) return { erro: `O título passou de ${LIMITE_TITULO} caracteres.` };
  if (texto.length > LIMITE_TEXTO) return { erro: `O texto passou de ${LIMITE_TEXTO} caracteres (a Helô lê tudo, a cada conversa).` };
  if (exemplo.length > LIMITE_EXEMPLO) return { erro: `O exemplo passou de ${LIMITE_EXEMPLO} caracteres.` };
  return { tipo, titulo, texto, exemplo: exemplo || null, clinica_id: clinicaId };
}

function traduzir(mensagem: string) {
  return /helo_memoria_titulo_unico|duplicate key/i.test(mensagem)
    ? "Já existe uma entrada com este título para o mesmo alcance."
    : mensagem;
}

function paraItem(l: Record<string, unknown>): ItemDeMemoria {
  return {
    id: l.id as number,
    clinicaId: (l.clinica_id as number | null) ?? null,
    tipo: l.tipo as ItemDeMemoria["tipo"],
    titulo: l.titulo as string,
    texto: l.texto as string,
    exemplo: (l.exemplo as string | null) ?? null,
    status: l.status as ItemDeMemoria["status"],
    origem: l.origem as string,
    aprovadoPor: (l.aprovado_por as string | null) ?? null,
    aprovadoEm: (l.aprovado_em as string | null) ?? null,
    criadoEm: l.criado_em as string,
  };
}

/** Aprovar, arquivar ou voltar para "sugerida". */
export async function mudarStatusDaMemoria(
  formData: FormData,
): Promise<ResultadoDaMemoria> {
  const sessao = await exigirAprovador();
  if ("erro" in sessao) return recusar(sessao.erro as string);

  const id = numero(formData, "id");
  const status = String(formData.get("status") ?? "");
  if (id === null) return recusar("Não deu para saber qual entrada mudar.");
  if (!["aprovada", "arquivada", "sugerida"].includes(status)) return recusar("Status inválido.");

  const mudanca =
    status === "aprovada"
      ? { status, aprovado_por: sessao.autorizacao.nome || "Aprovador", aprovado_em: new Date().toISOString(), atualizado_em: new Date().toISOString() }
      : { status, atualizado_em: new Date().toISOString() };

  const { data, error } = await sessao.supabase
    .from("helo_memoria")
    .update(mudanca)
    .eq("id", id)
    .select(CAMPOS)
    .maybeSingle();

  if (error) return recusar(`Não deu para salvar: ${traduzir(error.message)}`);
  if (!data) return recusar("Nada foi alterado: a entrada não foi encontrada ou o acesso foi negado.");

  revalidatePath("/memoria-da-helo");
  return { ok: true, mensagem: "Salvo.", item: paraItem(data) };
}

/** Editar o texto. Quem edita é o próprio aprovador, então o status não muda. */
export async function editarMemoria(formData: FormData): Promise<ResultadoDaMemoria> {
  const sessao = await exigirAprovador();
  if ("erro" in sessao) return recusar(sessao.erro as string);

  const id = numero(formData, "id");
  if (id === null) return recusar("Não deu para saber qual entrada editar.");
  const campos = lerCampos(formData);
  if ("erro" in campos) return recusar(campos.erro as string);

  const { data, error } = await sessao.supabase
    .from("helo_memoria")
    .update({ ...campos, atualizado_em: new Date().toISOString() })
    .eq("id", id)
    .select(CAMPOS)
    .maybeSingle();

  if (error) return recusar(`Não deu para salvar: ${traduzir(error.message)}`);
  if (!data) return recusar("Nada foi alterado: a entrada não foi encontrada ou o acesso foi negado.");

  revalidatePath("/memoria-da-helo");
  return { ok: true, mensagem: "Alterações salvas.", item: paraItem(data) };
}

/** Entrada escrita à mão pelo aprovador: nasce já aprovada, assinada por ele. */
export async function criarMemoria(formData: FormData): Promise<ResultadoDaMemoria> {
  const sessao = await exigirAprovador();
  if ("erro" in sessao) return recusar(sessao.erro as string);

  const campos = lerCampos(formData);
  if ("erro" in campos) return recusar(campos.erro as string);

  const agora = new Date().toISOString();
  const { data, error } = await sessao.supabase
    .from("helo_memoria")
    .insert({
      ...campos,
      status: "aprovada",
      origem: "painel",
      aprovado_por: sessao.autorizacao.nome || "Aprovador",
      aprovado_em: agora,
    })
    .select(CAMPOS)
    .single();

  if (error) return recusar(`Não deu para cadastrar: ${traduzir(error.message)}`);

  revalidatePath("/memoria-da-helo");
  return { ok: true, mensagem: "Entrada cadastrada e aprovada.", item: paraItem(data) };
}
