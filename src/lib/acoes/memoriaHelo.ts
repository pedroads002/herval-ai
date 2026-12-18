"use server";

/**
 * As gravações da tela "Memória da Helô".
 *
 *   salvarRegra     escreve (ou edita) a regra e, quando pedido, a coloca em uso.
 *   arquivarItem    tira de uso, ou descarta uma pista. Nunca apaga.
 *   restaurarItem   devolve um item arquivado para a fila de revisão.
 *
 * Só a Herval grava: a checagem daqui dá a mensagem em português e a RLS de
 * `helo_memoria` (`eh_herval_admin()`) é a tranca de verdade. O limite de
 * itens em uso (6 gerais + 6 próprias por clínica) é do gatilho
 * `helo_memoria_limite_vagas`, porque a leitura da Helô só pega esse tanto: um
 * aprovado a mais ficaria de fora sem ninguém ver.
 *
 * O n8n lê a tabela a cada resposta: aprovou aqui, vale na resposta seguinte,
 * sem publicar nada. Nada aqui toca no prompt nem no workflow.
 */

import { revalidatePath } from "next/cache";
import { carregarAutorizacao, ehHervalAdmin } from "@/lib/autorizacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import type { ResultadoDoCadastro } from "@/lib/acoes/resultadoDoCadastro";

const LIMITE_TITULO = 80;
const LIMITE_TEXTO = 280;
const TIPOS = [
  "boa_pratica",
  "erro_a_evitar",
  "exemplo",
  "objecao",
  "fato_clinica",
  "pergunta_frequente",
];

/** Palavras que o prompt da Helô proíbe sem exceção (regra 11) ou que foram vetadas. */
const PALAVRAS_PROIBIDAS = [
  "grátis",
  "gratis",
  "gratuit",
  "de graça",
  "de graca",
  "sem custo",
  "não custa nada",
  "nao custa nada",
  "não paga",
  "nao paga",
  "sem pagar",
  "sem compromisso",
  "bloqueado",
  "bloqueada",
];

function recusar(mensagem: string): ResultadoDoCadastro {
  return { ok: false, mensagem, envio: Date.now() };
}

function aceitar(mensagem: string): ResultadoDoCadastro {
  return { ok: true, mensagem, envio: Date.now() };
}

type ClienteDoServidor = Awaited<ReturnType<typeof criarClienteServidor>>;

async function exigirHerval(): Promise<
  { erro: string } | { supabase: ClienteDoServidor; quem: string }
> {
  if (!supabaseConfigurado()) {
    return { erro: "O Supabase não está configurado neste ambiente." };
  }
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) {
    return { erro: "Sua sessão expirou. Entre de novo para gravar." };
  }
  if (!ehHervalAdmin(autorizacao)) {
    return { erro: "Só a equipe da Herval pode mexer na memória." };
  }
  return {
    supabase: await criarClienteServidor(),
    quem: autorizacao.nome || "Herval",
  };
}

function numero(formData: FormData, campo: string) {
  const n = Number(String(formData.get(campo) ?? "").trim());
  return Number.isInteger(n) && n > 0 ? n : null;
}

function traduzir(mensagem: string, codigo?: string): string {
  if (mensagem.includes("helo_memoria_sem_vaga_geral")) {
    return "Não há vaga entre as regras gerais: a Helô lê até 6 regras gerais em uso (valem para todas as clínicas). Arquive uma antes.";
  }
  if (mensagem.includes("helo_memoria_sem_vaga")) {
    return "Não há vaga: a Helô lê até 6 regras próprias em uso por clínica. Arquive uma antes.";
  }
  if (codigo === "23505") {
    return "Já existe uma regra com esse título nesta clínica (ou em todas). Mude o título.";
  }
  return mensagem;
}

export async function salvarRegra(
  _anterior: ResultadoDoCadastro,
  formData: FormData,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);

  const id = numero(formData, "id");
  const titulo = String(formData.get("titulo") ?? "").trim();
  const texto = String(formData.get("texto") ?? "").trim();
  const tipo = String(formData.get("tipo") ?? "");
  const escopo = String(formData.get("escopo") ?? "");
  const colocarEmUso = String(formData.get("em_uso") ?? "") === "1";
  const confirmouGlobal = String(formData.get("confirma_global") ?? "") === "1";

  if (titulo.length < 3 || titulo.length > LIMITE_TITULO) {
    return recusar(`O título precisa ter de 3 a ${LIMITE_TITULO} caracteres.`);
  }
  if (texto.length < 10 || texto.length > LIMITE_TEXTO) {
    return recusar(`A regra precisa ter de 10 a ${LIMITE_TEXTO} caracteres.`);
  }
  if (!TIPOS.includes(tipo)) return recusar("Escolha o tipo da regra.");

  let clinicaId: number | null = null;
  if (escopo === "global") {
    if (!confirmouGlobal) {
      return recusar(
        'Regra para todas as clínicas pede confirmação: marque "Confirmo que vale para todas".',
      );
    }
  } else {
    const n = Number(escopo.replace("clinica:", ""));
    if (!escopo.startsWith("clinica:") || !Number.isInteger(n) || n <= 0) {
      return recusar("Escolha para qual clínica a regra vale.");
    }
    clinicaId = n;
  }

  const minusculo = `${titulo} ${texto}`.toLowerCase();
  const achada = PALAVRAS_PROIBIDAS.find((p) => minusculo.includes(p));
  if (achada) {
    return recusar(
      `O texto usa "${achada}", que o prompt da Helô proíbe. Reescreva sem essa palavra.`,
    );
  }

  const campos = {
    clinica_id: clinicaId,
    tipo,
    titulo,
    texto,
    atualizado_em: new Date().toISOString(),
    ...(colocarEmUso
      ? {
          status: "aprovada",
          aprovado_por: sessao.quem,
          aprovado_em: new Date().toISOString(),
        }
      : {}),
  };

  const { error } =
    id === null
      ? await sessao.supabase.from("helo_memoria").insert({
          ...campos,
          origem: "curadoria",
          status: colocarEmUso ? "aprovada" : "sugerida",
        })
      : await sessao.supabase.from("helo_memoria").update(campos).eq("id", id);

  if (error) return recusar(traduzir(error.message, error.code));

  revalidatePath("/memoria-helo");
  return aceitar(colocarEmUso ? "Regra em uso." : "Regra salva.");
}

async function mudarStatus(
  formData: FormData,
  status: "arquivada" | "sugerida",
  de: string[],
  sucesso: string,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);

  const id = numero(formData, "id");
  if (id === null) return recusar("Não deu para saber qual item mudar.");

  const { error } = await sessao.supabase
    .from("helo_memoria")
    .update({ status, atualizado_em: new Date().toISOString() })
    .eq("id", id)
    .in("status", de);

  if (error) return recusar(traduzir(error.message, error.code));

  revalidatePath("/memoria-helo");
  return aceitar(sucesso);
}

export async function arquivarItem(
  _anterior: ResultadoDoCadastro,
  formData: FormData,
): Promise<ResultadoDoCadastro> {
  return mudarStatus(
    formData,
    "arquivada",
    ["aprovada", "sugerida"],
    "Item arquivado.",
  );
}

export async function restaurarItem(
  _anterior: ResultadoDoCadastro,
  formData: FormData,
): Promise<ResultadoDoCadastro> {
  return mudarStatus(
    formData,
    "sugerida",
    ["arquivada"],
    "Item voltou para revisão.",
  );
}
