/**
 * A leitura dos modelos do chat: os templates ATIVOS da clínica de um lead.
 *
 * Roda só no servidor, com o cliente da SESSÃO (nunca `service_role`): quem
 * limita o que cada pessoa enxerga é a RLS de `templates`, `template_mensagens`
 * e `agendamentos`. O filtro por clínica aqui é só para a Herval, que enxerga
 * todas as clínicas, não misturar os modelos de uma na conversa de outra.
 */

import { criarClienteServidor } from "@/lib/supabase/servidor";
import {
  FORMATOS_DE_MENSAGEM,
  type FormatoDeMensagem,
} from "@/data/templates";
import {
  primeiroNomeDe,
  textoDaConsulta,
  usaDataEHorario,
  type MensagemDoModelo,
  type ModeloDoChat,
} from "@/lib/modelosDoChat";

type ClienteDoServidor = Awaited<ReturnType<typeof criarClienteServidor>>;

export type LeituraDosModelos = {
  falha: string | null;
  lead: { nome: string; telefone: string; clinicaId: number } | null;
  modelos: ModeloDoChat[];
  primeiroNome: string;
  consulta: string | null;
};

const VAZIA: LeituraDosModelos = {
  falha: null,
  lead: null,
  modelos: [],
  primeiroNome: "",
  consulta: null,
};

function formatoValido(valor: string): FormatoDeMensagem | null {
  return (FORMATOS_DE_MENSAGEM as readonly string[]).includes(valor)
    ? (valor as FormatoDeMensagem)
    : null;
}

/** Agora em Brasília, como "AAAA-MM-DD HH:MM", para comparar texto com texto. */
function agoraEmBrasilia(): string {
  const partes = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
  return partes.replace("T", " ");
}

export async function lerModelosDoLead(
  supabase: ClienteDoServidor,
  leadId: number,
): Promise<LeituraDosModelos> {
  const { data: lead, error: erroDoLead } = await supabase
    .from("leads")
    .select("nome, telefone, clinica_id")
    .eq("id", leadId)
    .maybeSingle();

  if (erroDoLead) {
    return { ...VAZIA, falha: `Não deu para ler o lead: ${erroDoLead.message}` };
  }
  if (!lead || typeof lead.clinica_id !== "number") {
    return { ...VAZIA, falha: "Este lead não está disponível." };
  }

  const clinicaId = lead.clinica_id;
  const dadosDoLead = {
    nome: String(lead.nome ?? ""),
    telefone: String(lead.telefone ?? ""),
    clinicaId,
  };

  const [respostaDosTemplates, respostaDasCategorias, respostaDaConsulta] =
    await Promise.all([
      supabase
        .from("templates")
        .select("id, categoria_id, nome")
        .eq("clinica_id", clinicaId)
        // No chat aparece o que está marcado "no chat" e também o template das
        // automações (ativo): um não precisa ser marcado duas vezes.
        .or("ativo.eq.true,no_chat.eq.true")
        .limit(500),
      supabase
        .from("template_categorias")
        .select("id, nome_exibicao, ordem, sistema")
        .eq("ativa", true)
        .order("ordem", { ascending: true })
        .limit(200),
      supabase
        .from("agendamentos")
        .select("data_consulta, hora_consulta")
        .eq("lead_id", leadId)
        .eq("status", "Agendada")
        .not("hora_consulta", "is", null)
        .order("data_consulta", { ascending: true })
        .order("hora_consulta", { ascending: true })
        .limit(10),
    ]);

  const erro =
    respostaDosTemplates.error ??
    respostaDasCategorias.error ??
    respostaDaConsulta.error;
  if (erro) {
    return {
      ...VAZIA,
      lead: dadosDoLead,
      falha: `Não deu para ler os modelos: ${erro.message}`,
    };
  }

  // A próxima consulta que ainda não passou.
  const agora = agoraEmBrasilia();
  const proxima = (respostaDaConsulta.data ?? []).find(
    (c) =>
      `${c.data_consulta} ${String(c.hora_consulta).slice(0, 5)}` > agora,
  );
  const consulta = proxima
    ? textoDaConsulta(String(proxima.data_consulta), String(proxima.hora_consulta))
    : null;

  const templates = respostaDosTemplates.data ?? [];
  const categorias = new Map(
    (respostaDasCategorias.data ?? []).map((c) => [c.id, c]),
  );

  // Só templates de categoria ligada.
  const visiveis = templates.filter((t) => categorias.has(t.categoria_id));

  const mensagensPorTemplate = new Map<number, MensagemDoModelo[]>();
  if (visiveis.length > 0) {
    const { data: linhas, error: erroDasMensagens } = await supabase
      .from("template_mensagens")
      .select("template_id, ordem, formato, texto, midia_url")
      .in(
        "template_id",
        visiveis.map((t) => t.id),
      )
      .order("ordem", { ascending: true })
      .limit(5000);

    if (erroDasMensagens) {
      return {
        ...VAZIA,
        lead: dadosDoLead,
        falha: `Não deu para ler as mensagens dos modelos: ${erroDasMensagens.message}`,
      };
    }

    for (const linha of linhas ?? []) {
      const formato = formatoValido(String(linha.formato));
      if (formato === null) continue;
      const lista = mensagensPorTemplate.get(linha.template_id) ?? [];
      lista.push({
        formato,
        texto: linha.texto ?? null,
        midiaUrl: linha.midia_url ?? null,
      });
      mensagensPorTemplate.set(linha.template_id, lista);
    }
  }

  const comOrdem = visiveis.map((t) => {
    const categoria = categorias.get(t.categoria_id)!;
    const mensagens = mensagensPorTemplate.get(t.id) ?? [];
    const modelo: ModeloDoChat = {
      id: t.id,
      nome: t.nome,
      categoria: categoria.nome_exibicao,
      categoriaSistema: Boolean(categoria.sistema),
      usaDataEHorario: usaDataEHorario(mensagens),
      mensagens,
    };
    return { modelo, ordem: Number(categoria.ordem) };
  });

  const modelos = comOrdem
    // Template sem mensagem não tem o que enviar.
    .filter(({ modelo }) => modelo.mensagens.length > 0)
    .sort(
      (a, b) =>
        a.ordem - b.ordem || a.modelo.nome.localeCompare(b.modelo.nome, "pt-BR"),
    )
    .map(({ modelo }) => modelo);

  return {
    falha: null,
    lead: dadosDoLead,
    modelos,
    primeiroNome: primeiroNomeDe(dadosDoLead.nome),
    consulta,
  };
}
