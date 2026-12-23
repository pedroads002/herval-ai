/**
 * A via de leitura da tela "Teste da IA".
 *
 * Lê as clínicas ativas (as de teste ficam de fora, como no resto do painel), os
 * cenários da clínica escolhida, os modelos e os dados cadastrados dela, que
 * trocam os marcadores `{...}` dos textos. Só a equipe Herval chega aqui: a
 * página exige ADM e a RLS das tabelas também (`eh_herval_admin()`).
 *
 * Roda apenas no servidor.
 */
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { LISTA_DE_CLIENTES_DE_TESTE } from "@/lib/clientesDeTeste";
import {
  AUTORES,
  type AutorMensagem,
  type Cenario,
  type DadosDaClinicaParaMarcadores,
  type DadosDoTesteIa,
} from "@/data/testeIa";

type LinhaDeMensagem = {
  id: number;
  ordem: number;
  autor: string;
  texto: string;
  fonte: string | null;
};

type LinhaDeCenario = {
  id: number;
  clinica_id: number | null;
  nome: string;
  descricao: string;
  ativo: boolean;
  ordem: number;
  teste_ia_mensagens: LinhaDeMensagem[] | null;
};

const SEM_DADOS: DadosDoTesteIa = {
  clinicas: [],
  cenarios: [],
  modelos: [],
  dadosDaClinica: null,
  clinicaEscolhida: null,
  falha: null,
};

function paraCenario(linha: LinhaDeCenario): Cenario {
  const mensagens = [...(linha.teste_ia_mensagens ?? [])].sort(
    (a, b) => a.ordem - b.ordem || a.id - b.id,
  );
  return {
    id: linha.id,
    clinicaId: linha.clinica_id,
    nome: linha.nome,
    descricao: linha.descricao,
    ativo: linha.ativo,
    mensagens: mensagens.map((m) => ({
      autor: (AUTORES as string[]).includes(m.autor)
        ? (m.autor as AutorMensagem)
        : "Sistema",
      texto: m.texto,
      ...(m.fonte ? { fonte: m.fonte } : {}),
    })),
  };
}

const CAMPOS_DO_CENARIO =
  "id, clinica_id, nome, descricao, ativo, ordem, teste_ia_mensagens(id, ordem, autor, texto, fonte)";

/**
 * @param escolha A clínica escolhida no filtro (id), "modelos" para ver só os
 *   modelos, ou "primeira" para abrir a primeira clínica ativa da lista.
 */
export async function carregarTesteIa(
  escolha: number | "modelos" | "primeira",
): Promise<DadosDoTesteIa> {
  if (!supabaseConfigurado()) {
    return {
      ...SEM_DADOS,
      falha: "O Supabase não está configurado neste ambiente.",
    };
  }

  const supabase = await criarClienteServidor();

  const [respostaClinicas, respostaModelos] = await Promise.all([
    supabase
      .from("clinicas")
      .select("id, nome, nome_exibicao")
      .eq("ativa", true)
      .not("id", "in", LISTA_DE_CLIENTES_DE_TESTE)
      .order("nome", { ascending: true }),
    supabase
      .from("teste_ia_cenarios")
      .select(CAMPOS_DO_CENARIO)
      .is("clinica_id", null)
      .order("ordem", { ascending: true })
      .order("id", { ascending: true }),
  ]);

  const erroInicial = respostaClinicas.error ?? respostaModelos.error;
  if (erroInicial) {
    return {
      ...SEM_DADOS,
      falha: `Não deu para ler o Teste da IA: ${erroInicial.message}`,
    };
  }

  const clinicas = (
    (respostaClinicas.data ?? []) as {
      id: number;
      nome: string | null;
      nome_exibicao: string | null;
    }[]
  ).map((c) => ({
    id: c.id,
    nome:
      (c.nome ?? "").trim() ||
      (c.nome_exibicao ?? "").trim() ||
      `Clínica ${c.id}`,
  }));

  // Uma clínica fora da lista (inativa, de teste ou que não existe) não abre.
  let clinicaId: number | null = null;
  if (escolha === "primeira") clinicaId = clinicas[0]?.id ?? null;
  else if (escolha !== "modelos" && clinicas.some((c) => c.id === escolha)) {
    clinicaId = escolha;
  }

  const modelos = ((respostaModelos.data ?? []) as LinhaDeCenario[]).map(
    paraCenario,
  );

  if (clinicaId === null) {
    return {
      clinicas,
      cenarios: [],
      modelos,
      dadosDaClinica: null,
      clinicaEscolhida: null,
      falha: null,
    };
  }

  const [respostaCenarios, dadosDaClinica] = await Promise.all([
    supabase
      .from("teste_ia_cenarios")
      .select(CAMPOS_DO_CENARIO)
      .eq("clinica_id", clinicaId)
      .order("ordem", { ascending: true })
      .order("id", { ascending: true }),
    lerDadosDaClinica(supabase, clinicaId),
  ]);

  if (respostaCenarios.error) {
    return {
      ...SEM_DADOS,
      falha: `Não deu para ler o Teste da IA: ${respostaCenarios.error.message}`,
    };
  }

  return {
    clinicas,
    cenarios: ((respostaCenarios.data ?? []) as LinhaDeCenario[]).map(
      paraCenario,
    ),
    modelos,
    dadosDaClinica,
    clinicaEscolhida: clinicaId,
    falha: null,
  };
}

type Supabase = Awaited<ReturnType<typeof criarClienteServidor>>;

async function lerDadosDaClinica(
  supabase: Supabase,
  clinicaId: number,
): Promise<DadosDaClinicaParaMarcadores | null> {
  const { data: linha } = await supabase
    .from("clinicas")
    .select(
      "nome, nome_exibicao, endereco, cidade, horario_funcionamento, parcelamento, formas_pagamento, avaliacao_valor",
    )
    .eq("id", clinicaId)
    .maybeSingle();
  if (!linha) return null;

  // Quem atende na clínica: o primeiro profissional ativo de uma unidade dela.
  let profissional = "";
  const { data: unidades } = await supabase
    .from("unidades")
    .select("id")
    .eq("clinica_id", clinicaId);
  const idsDasUnidades = (unidades ?? []).map((u) => u.id as number);
  if (idsDasUnidades.length > 0) {
    const { data: vinculos } = await supabase
      .from("profissional_unidades")
      .select("profissional_id")
      .in("unidade_id", idsDasUnidades);
    const idsDosProfissionais = [
      ...new Set((vinculos ?? []).map((v) => v.profissional_id as number)),
    ];
    if (idsDosProfissionais.length > 0) {
      const { data: pessoas } = await supabase
        .from("profissionais")
        .select("nome")
        .in("id", idsDosProfissionais)
        .eq("ativo", true)
        .order("nome", { ascending: true })
        .limit(1);
      profissional = ((pessoas ?? [])[0]?.nome as string | undefined) ?? "";
    }
  }

  const formas = Array.isArray(linha.formas_pagamento)
    ? (linha.formas_pagamento as string[]).join(", ")
    : "";
  const valor =
    linha.avaliacao_valor === null || linha.avaliacao_valor === undefined
      ? ""
      : `R$ ${Number(linha.avaliacao_valor).toLocaleString("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;

  return {
    clinica: ((linha.nome_exibicao as string | null) ?? "").trim() ||
      ((linha.nome as string | null) ?? "").trim(),
    endereco: ((linha.endereco as string | null) ?? "").trim(),
    cidade: ((linha.cidade as string | null) ?? "").trim(),
    profissional: profissional.trim(),
    formas_de_pagamento: formas,
    parcelamento:
      linha.parcelamento === null || linha.parcelamento === undefined
        ? ""
        : String(linha.parcelamento),
    horario_de_atendimento: (
      (linha.horario_funcionamento as string | null) ?? ""
    ).trim(),
    avaliacao_valor: valor,
  };
}
