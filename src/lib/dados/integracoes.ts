/**
 * A via de leitura da tela de Integrações (só ADM Herval).
 *
 * A tela só LÊ: o status de cada integração sai do cadastro da clínica
 * (`clinicas`) e da tabela `integracoes_whatsapp`, nada é gravado e nenhuma
 * conexão é tocada (nem a do WhatsApp). Só aparece "preenchido ou não" — o
 * número do WhatsApp, os códigos da Meta e o id da agenda ficam de fora de
 * propósito, para a tela não virar vitrine de identificadores.
 *
 * Clínicas ativas, sem as de teste (18 e 28), como nas outras telas.
 */
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { LISTA_DE_CLIENTES_DE_TESTE } from "@/lib/clientesDeTeste";
import type {
  CartaoDeIntegracao,
  ClinicaDaIntegracao,
} from "@/data/integracoes";

export type DadosDeIntegracoes = {
  clinicas: ClinicaDaIntegracao[];
  /** A clínica aberta no filtro; nulo = nenhuma escolhida ainda. */
  clinicaEscolhida: number | null;
  cartoes: CartaoDeIntegracao[];
  falha: string | null;
};

const VAZIO: DadosDeIntegracoes = {
  clinicas: [],
  clinicaEscolhida: null,
  cartoes: [],
  falha: null,
};

const preenchido = (valor: string | null | undefined) =>
  (valor ?? "").trim() !== "";

type LinhaDaClinica = {
  id: number;
  nome: string | null;
  nome_exibicao: string | null;
  instancia_whatsapp: string | null;
  meta_dataset_id: string | null;
  meta_page_id: string | null;
  google_calendar_id: string | null;
};

function montarCartoes(
  c: LinhaDaClinica,
  statusDoWhatsapp: string | null,
): CartaoDeIntegracao[] {
  // WhatsApp: a instância é o que o atendimento usa para enviar e receber; o
  // status do QR (quando a clínica conectou pelo painel) diz se está de pé.
  const temInstancia = preenchido(c.instancia_whatsapp);
  const conectando =
    statusDoWhatsapp !== null &&
    ["preparando", "aguardando_qr", "qr_expirado", "conectando"].includes(
      statusDoWhatsapp,
    );
  const whatsapp: CartaoDeIntegracao =
    statusDoWhatsapp === "conectado"
      ? {
          id: "whatsapp",
          nome: "WhatsApp",
          descricao: "Canal de conversa com os leads e pacientes.",
          situacao: "conectada",
          etiqueta: "Conectado",
          itens: [
            { rotulo: "Conexão", ok: true, detalhe: "WhatsApp conectado pelo painel." },
          ],
        }
      : conectando
        ? {
            id: "whatsapp",
            nome: "WhatsApp",
            descricao: "Canal de conversa com os leads e pacientes.",
            situacao: "em_andamento",
            etiqueta: "Conectando",
            itens: [
              {
                rotulo: "Conexão",
                ok: false,
                detalhe: "A clínica começou a conectar e ainda não terminou.",
              },
            ],
          }
        : temInstancia
          ? {
              id: "whatsapp",
              nome: "WhatsApp",
              descricao: "Canal de conversa com os leads e pacientes.",
              situacao: "conectada",
              etiqueta: "Configurado",
              itens: [
                {
                  rotulo: "Número",
                  ok: true,
                  detalhe:
                    "A clínica tem um número de WhatsApp ligado ao atendimento (cadastro feito pela equipe).",
                },
              ],
            }
          : {
              id: "whatsapp",
              nome: "WhatsApp",
              descricao: "Canal de conversa com os leads e pacientes.",
              situacao: "nao_conectada",
              etiqueta: "Não conectado",
              itens: [
                {
                  rotulo: "Número",
                  ok: false,
                  detalhe: "A clínica ainda não tem WhatsApp ligado ao atendimento.",
                },
              ],
            };

  const temPixel = preenchido(c.meta_dataset_id);
  const temPagina = preenchido(c.meta_page_id);
  const meta: CartaoDeIntegracao = {
    id: "meta",
    nome: "Meta (anúncios)",
    descricao:
      "Envio dos agendamentos, comparecimentos e vendas para a Meta, para melhorar os anúncios.",
    situacao: temPixel ? "conectada" : "nao_conectada",
    etiqueta: temPixel ? (temPagina ? "Conectado" : "Parcial") : "Não conectado",
    itens: [
      {
        rotulo: "Pixel / conjunto de dados",
        ok: temPixel,
        detalhe: temPixel
          ? "Configurado: os eventos da clínica são enviados."
          : "Não configurado: nenhum evento é enviado à Meta.",
      },
      {
        rotulo: "Página do Facebook (anúncio de WhatsApp)",
        ok: temPagina,
        detalhe: temPagina
          ? "Vinculada: o clique do anúncio de WhatsApp pode ser rastreado."
          : "Não vinculada: o clique do anúncio de WhatsApp ainda não é rastreado.",
      },
    ],
  };

  const temAgenda = preenchido(c.google_calendar_id);
  const agenda: CartaoDeIntegracao = {
    id: "agenda",
    nome: "Google Agenda",
    descricao: "Cada consulta marcada vira um evento na agenda da clínica.",
    situacao: temAgenda ? "conectada" : "nao_conectada",
    etiqueta: temAgenda ? "Conectado" : "Não conectado",
    itens: [
      {
        rotulo: "Agenda da clínica",
        ok: temAgenda,
        detalhe: temAgenda
          ? "Configurada: as consultas são criadas na agenda."
          : "Não configurada: as consultas ficam só no painel.",
      },
    ],
  };

  return [whatsapp, meta, agenda];
}

/**
 * @param escolha O id da clínica do filtro, ou nulo para nenhuma ainda.
 */
export async function carregarIntegracoes(
  escolha: number | null,
): Promise<DadosDeIntegracoes> {
  if (!supabaseConfigurado()) {
    return { ...VAZIO, falha: "O Supabase não está configurado neste ambiente." };
  }

  const supabase = await criarClienteServidor();

  const { data, error } = await supabase
    .from("clinicas")
    .select(
      "id, nome, nome_exibicao, instancia_whatsapp, meta_dataset_id, meta_page_id, google_calendar_id",
    )
    .eq("ativa", true)
    .not("id", "in", LISTA_DE_CLIENTES_DE_TESTE)
    .order("nome", { ascending: true });
  if (error) {
    return { ...VAZIO, falha: `Não deu para ler as clínicas: ${error.message}` };
  }

  const linhas = (data ?? []) as LinhaDaClinica[];
  const clinicas: ClinicaDaIntegracao[] = linhas.map((c) => ({
    id: c.id,
    nome:
      (c.nome ?? "").trim() ||
      (c.nome_exibicao ?? "").trim() ||
      `Clínica ${c.id}`,
  }));

  const escolhida = linhas.find((c) => c.id === escolha) ?? null;
  if (!escolhida) {
    return { ...VAZIO, clinicas };
  }

  const { data: whatsapp, error: erroDoWhatsapp } = await supabase
    .from("integracoes_whatsapp")
    .select("status")
    .eq("clinica_id", escolhida.id)
    .maybeSingle();
  if (erroDoWhatsapp) {
    return {
      ...VAZIO,
      clinicas,
      clinicaEscolhida: escolhida.id,
      falha: `Não deu para ler o status do WhatsApp: ${erroDoWhatsapp.message}`,
    };
  }

  return {
    clinicas,
    clinicaEscolhida: escolhida.id,
    cartoes: montarCartoes(escolhida, (whatsapp?.status as string | null) ?? null),
    falha: null,
  };
}
