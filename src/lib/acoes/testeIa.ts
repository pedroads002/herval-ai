"use server";

/**
 * As gravações da tela "Teste da IA".
 *
 *   salvarCenario     cria ou edita um cenário e a lista de mensagens dele.
 *   copiarCenario     copia um cenário (ou modelo) para uma clínica ou para os modelos.
 *   excluirCenario    apaga um cenário e as mensagens dele.
 *
 * Só a equipe Herval (ADM) grava: a checagem daqui dá a mensagem em português e
 * a RLS das duas tabelas (`eh_herval_admin()`) é a tranca de verdade. Nada aqui
 * chama uma IA nem envia mensagem a um lead: são só roteiros para conferir o tom.
 */

import { revalidatePath } from "next/cache";
import { carregarAutorizacao, ehHervalAdmin } from "@/lib/autorizacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { LISTA_DE_CLIENTES_DE_TESTE } from "@/lib/clientesDeTeste";
import type { ResultadoDoCadastro } from "@/lib/acoes/resultadoDoCadastro";

const LIMITE_NOME = 80;
const LIMITE_DESCRICAO = 300;
const LIMITE_TEXTO = 1000;
const LIMITE_FONTE = 200;
const LIMITE_MENSAGENS = 60;
const AUTORES = ["Lead", "IA", "Humano", "Sistema"];

/**
 * Palavras que o prompt da Helô proíbe sem exceção. Valem para o que a IA e a
 * equipe dizem no roteiro (o lead pode falar o que quiser: é ele quem pergunta).
 */
const PALAVRAS_PROIBIDAS = [
  "grátis",
  "gratis",
  "gratuit",
  "de graça",
  "de graca",
  "sem custo",
  "não custa nada",
  "nao custa nada",
  "sem pagar",
  "sem compromisso",
];

function recusar(mensagem: string): ResultadoDoCadastro {
  return { ok: false, mensagem, envio: Date.now() };
}

function aceitar(mensagem: string): ResultadoDoCadastro {
  return { ok: true, mensagem, envio: Date.now() };
}

type ClienteDoServidor = Awaited<ReturnType<typeof criarClienteServidor>>;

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
    return { erro: "Só a equipe da Herval pode mexer no Teste da IA." };
  }
  return { supabase: await criarClienteServidor() };
}

/** A clínica existe, está ativa e não é de teste? Nulo (modelo) sempre vale. */
async function clinicaValida(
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
  if (!data || data.ativa !== true) {
    return "Escolha uma clínica ativa.";
  }
  return null;
}

type MensagemRecebida = {
  id: number | null;
  autor: string;
  texto: string;
  fonte: string;
};

function lerMensagens(
  bruto: string,
): { erro: string } | { mensagens: MensagemRecebida[] } {
  let lista: unknown;
  try {
    lista = JSON.parse(bruto);
  } catch {
    return { erro: "As mensagens vieram num formato inválido. Recarregue a tela." };
  }
  if (!Array.isArray(lista) || lista.length === 0) {
    return { erro: "O cenário precisa de pelo menos uma mensagem." };
  }
  if (lista.length > LIMITE_MENSAGENS) {
    return { erro: `Um cenário aceita até ${LIMITE_MENSAGENS} mensagens.` };
  }

  const mensagens: MensagemRecebida[] = [];
  for (let i = 0; i < lista.length; i++) {
    const item = lista[i] as Record<string, unknown>;
    const autor = String(item?.autor ?? "");
    const texto = String(item?.texto ?? "").trim();
    const fonte = String(item?.fonte ?? "").trim();
    const id =
      typeof item?.id === "number" && Number.isInteger(item.id) && item.id > 0
        ? item.id
        : null;

    if (!AUTORES.includes(autor)) {
      return { erro: `Mensagem ${i + 1}: escolha quem fala.` };
    }
    if (texto === "") return { erro: `Mensagem ${i + 1}: escreva o texto.` };
    if (texto.length > LIMITE_TEXTO) {
      return {
        erro: `Mensagem ${i + 1}: passou de ${LIMITE_TEXTO} caracteres.`,
      };
    }
    if (fonte.length > LIMITE_FONTE) {
      return {
        erro: `Mensagem ${i + 1}: a origem passou de ${LIMITE_FONTE} caracteres.`,
      };
    }
    if (autor === "IA" || autor === "Humano") {
      const minusculo = texto.toLowerCase();
      const achada = PALAVRAS_PROIBIDAS.find((p) => minusculo.includes(p));
      if (achada) {
        return {
          erro: `Mensagem ${i + 1}: o texto usa "${achada}", que o prompt da Helô proíbe. Reescreva sem essa palavra.`,
        };
      }
    }
    mensagens.push({ id, autor, texto, fonte });
  }
  return { mensagens };
}

function numero(valor: FormDataEntryValue | null) {
  const n = Number(String(valor ?? "").trim());
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function salvarCenario(
  _anterior: ResultadoDoCadastro,
  formData: FormData,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);
  const { supabase } = sessao;

  const id = numero(formData.get("id"));
  const clinicaId = numero(formData.get("clinica"));
  const nome = String(formData.get("nome") ?? "").trim();
  const descricao = String(formData.get("descricao") ?? "").trim();
  const ativo = String(formData.get("ativo") ?? "") === "1";

  if (nome.length < 3 || nome.length > LIMITE_NOME) {
    return recusar(`O nome precisa ter de 3 a ${LIMITE_NOME} caracteres.`);
  }
  if (descricao.length > LIMITE_DESCRICAO) {
    return recusar(`A descrição passou de ${LIMITE_DESCRICAO} caracteres.`);
  }

  const lidas = lerMensagens(String(formData.get("mensagens") ?? ""));
  if ("erro" in lidas) return recusar(lidas.erro);

  const erroDaClinica = await clinicaValida(supabase, clinicaId);
  if (erroDaClinica !== null) return recusar(erroDaClinica);

  let cenarioId = id;

  if (cenarioId === null) {
    const { data, error } = await supabase
      .from("teste_ia_cenarios")
      .insert({ clinica_id: clinicaId, nome, descricao, ativo })
      .select("id")
      .single();
    if (error || !data) {
      return recusar(`Não deu para criar o cenário: ${error?.message ?? "sem resposta"}`);
    }
    cenarioId = data.id as number;
  } else {
    const { data, error } = await supabase
      .from("teste_ia_cenarios")
      .update({
        nome,
        descricao,
        ativo,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", cenarioId)
      .select("id");
    if (error) return recusar(`Não deu para salvar: ${error.message}`);
    if (!data || data.length === 0) {
      return recusar("Esse cenário não existe mais. Recarregue a tela.");
    }
  }

  // Mensagens que já existiam e continuam: atualiza. Novas: insere. As que
  // sumiram da lista: sai por último, para uma falha no meio nunca deixar o
  // cenário sem conversa.
  const { data: existentes, error: erroAoLer } = await supabase
    .from("teste_ia_mensagens")
    .select("id")
    .eq("cenario_id", cenarioId);
  if (erroAoLer) {
    return recusar(`Não deu para ler as mensagens: ${erroAoLer.message}`);
  }
  const idsExistentes = new Set((existentes ?? []).map((m) => m.id as number));
  const idsMantidos = new Set<number>();

  for (let ordem = 0; ordem < lidas.mensagens.length; ordem++) {
    const m = lidas.mensagens[ordem];
    const campos = {
      ordem: ordem + 1,
      autor: m.autor,
      texto: m.texto,
      fonte: m.fonte === "" ? null : m.fonte,
    };
    if (m.id !== null && idsExistentes.has(m.id)) {
      idsMantidos.add(m.id);
      const { error } = await supabase
        .from("teste_ia_mensagens")
        .update(campos)
        .eq("id", m.id);
      if (error) return recusar(`Não deu para salvar a mensagem ${ordem + 1}: ${error.message}`);
    } else {
      const { error } = await supabase
        .from("teste_ia_mensagens")
        .insert({ cenario_id: cenarioId, ...campos });
      if (error) return recusar(`Não deu para salvar a mensagem ${ordem + 1}: ${error.message}`);
    }
  }

  const aRemover = [...idsExistentes].filter((x) => !idsMantidos.has(x));
  if (aRemover.length > 0) {
    const { error } = await supabase
      .from("teste_ia_mensagens")
      .delete()
      .in("id", aRemover);
    if (error) return recusar(`Não deu para tirar as mensagens apagadas: ${error.message}`);
  }

  revalidatePath("/teste-ia");
  return aceitar(id === null ? "Cenário criado." : "Cenário salvo.");
}

/**
 * Copia um cenário para uma clínica (ou para os modelos, com `destino` nulo).
 * Os marcadores `{...}` vão junto: na clínica nova eles se preenchem com os dados
 * dela, e não com os da clínica de origem.
 */
export async function copiarCenario(
  origemId: number,
  destino: number | null,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);
  const { supabase } = sessao;

  if (!Number.isInteger(origemId) || origemId <= 0) {
    return recusar("Não deu para saber qual cenário copiar.");
  }
  const erroDaClinica = await clinicaValida(supabase, destino);
  if (erroDaClinica !== null) return recusar(erroDaClinica);

  const { data: origem, error: erroDaOrigem } = await supabase
    .from("teste_ia_cenarios")
    .select("id, clinica_id, nome, descricao, ativo")
    .eq("id", origemId)
    .maybeSingle();
  if (erroDaOrigem) return recusar(`Não deu para ler o cenário: ${erroDaOrigem.message}`);
  if (!origem) return recusar("Esse cenário não existe mais.");

  const { data: mensagens, error: erroDasMensagens } = await supabase
    .from("teste_ia_mensagens")
    .select("ordem, autor, texto, fonte")
    .eq("cenario_id", origemId)
    .order("ordem", { ascending: true });
  if (erroDasMensagens) {
    return recusar(`Não deu para ler as mensagens: ${erroDasMensagens.message}`);
  }

  const mesmoLugar = (origem.clinica_id as number | null) === destino;
  const nome = mesmoLugar
    ? `${String(origem.nome).slice(0, LIMITE_NOME - 8)} (cópia)`
    : String(origem.nome);

  const { data: novo, error: erroAoCriar } = await supabase
    .from("teste_ia_cenarios")
    .insert({
      clinica_id: destino,
      nome,
      descricao: origem.descricao,
      ativo: origem.ativo,
    })
    .select("id")
    .single();
  if (erroAoCriar || !novo) {
    return recusar(`Não deu para copiar: ${erroAoCriar?.message ?? "sem resposta"}`);
  }

  if ((mensagens ?? []).length > 0) {
    const { error } = await supabase.from("teste_ia_mensagens").insert(
      (mensagens ?? []).map((m) => ({
        cenario_id: novo.id as number,
        ordem: m.ordem,
        autor: m.autor,
        texto: m.texto,
        fonte: m.fonte,
      })),
    );
    if (error) {
      return recusar(`O cenário foi criado, mas as mensagens não: ${error.message}`);
    }
  }

  revalidatePath("/teste-ia");
  return aceitar("Cenário copiado.");
}

export async function excluirCenario(
  cenarioId: number,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirHerval();
  if ("erro" in sessao) return recusar(sessao.erro);
  const { supabase } = sessao;

  if (!Number.isInteger(cenarioId) || cenarioId <= 0) {
    return recusar("Não deu para saber qual cenário apagar.");
  }

  const { error: erroDasMensagens } = await supabase
    .from("teste_ia_mensagens")
    .delete()
    .eq("cenario_id", cenarioId);
  if (erroDasMensagens) {
    return recusar(`Não deu para apagar as mensagens: ${erroDasMensagens.message}`);
  }
  const { error } = await supabase
    .from("teste_ia_cenarios")
    .delete()
    .eq("id", cenarioId);
  if (error) return recusar(`Não deu para apagar o cenário: ${error.message}`);

  revalidatePath("/teste-ia");
  return aceitar("Cenário apagado.");
}
