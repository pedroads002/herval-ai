import { randomUUID } from "node:crypto";
import { carregarAutorizacao, ehHervalAdmin } from "@/lib/autorizacao";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { LISTA_DE_CLIENTES_DE_TESTE } from "@/lib/clientesDeTeste";
import {
  ENVIO_DE_ARQUIVO_NO_FOLLOW_UP,
  ETAPAS_DE_FOLLOW_UP,
  PASTA_DE_ARQUIVOS_FOLLOW_UP,
  TIPOS_DE_ARQUIVO_FOLLOW_UP,
} from "@/data/followUp";

/**
 * Sobe o áudio ou a imagem de uma mensagem da régua (follow-up) e devolve o
 * endereço público para a tela gravar em `follow_up_mensagens.midia_url`.
 *
 * Mesma ideia de `api/admin/templates/midia` (leia lá por que o upload passa
 * pela `service_role`: o bucket `clinicas-midia` é público para leitura, mas
 * sem política de escrita para quem está logado). Aqui a pasta é
 * `follow-up-painel/<clínica ou padrao>/<etapa>/`, e não a dos templates,
 * para os arquivos das duas telas nunca se misturarem.
 *
 * Conferido, em ordem: interruptor ligado; papel `herval_admin`; etapa;
 * clínica (ativa e fora dos testes, ou "padrão"); formato; tipo do arquivo e
 * tamanho. O arquivo fica legível por quem tiver o endereço: é material de
 * divulgação, não documento de paciente.
 */

/** 16 MB: o teto do WhatsApp para áudio. Imagem cabe de sobra. */
const TAMANHO_MAXIMO = 16 * 1024 * 1024;
const BUCKET = "clinicas-midia";

function recusar(motivo: string, status: number) {
  return Response.json({ ok: false, motivo }, { status });
}

/** O nome do arquivo, limpo para virar parte de um endereço. */
function nomeLimpo(nome: string) {
  const semCaminho = nome.split(/[\\/]/).pop() ?? "arquivo";
  const limpo = semCaminho
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-.]+/, "")
    .slice(0, 80);
  return limpo === "" ? "arquivo" : limpo;
}

export async function POST(request: Request) {
  if (!ENVIO_DE_ARQUIVO_NO_FOLLOW_UP) {
    return recusar(
      "O envio de áudio e imagem na régua ainda não está ligado.",
      503,
    );
  }

  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) return recusar("Sessão expirada.", 401);
  if (!ehHervalAdmin(autorizacao))
    return recusar("Acesso não autorizado.", 403);

  if (!supabaseConfigurado()) {
    return recusar("O Supabase não está configurado neste ambiente.", 503);
  }
  const clienteAdmin = criarClienteAdmin();
  if (!clienteAdmin) {
    return recusar(
      "O envio de arquivo não está configurado neste ambiente (falta SUPABASE_SERVICE_ROLE_KEY).",
      503,
    );
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) return recusar("Envio inválido.", 400);

  const etapa = String(formData.get("etapa") ?? "").trim();
  if (!(ETAPAS_DE_FOLLOW_UP as string[]).includes(etapa)) {
    return recusar("Etapa inválida.", 400);
  }

  const formato = String(formData.get("formato") ?? "").trim();
  if (formato !== "audio" && formato !== "imagem") {
    return recusar("Este formato de mensagem não leva arquivo.", 400);
  }
  const tiposAceitos = TIPOS_DE_ARQUIVO_FOLLOW_UP[formato];

  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return recusar("Escolha um arquivo.", 400);
  }
  if (arquivo.size > TAMANHO_MAXIMO) {
    return recusar(
      `O arquivo tem ${Math.ceil(arquivo.size / (1024 * 1024))} MB e o limite é ${TAMANHO_MAXIMO / (1024 * 1024)} MB.`,
      413,
    );
  }
  if (!tiposAceitos.includes(arquivo.type)) {
    return recusar(
      `Este arquivo (${arquivo.type || "tipo desconhecido"}) não serve como ${formato === "audio" ? "áudio" : "imagem"}.`,
      415,
    );
  }

  // A clínica da pasta é conferida no banco: só uma ativa e fora dos testes.
  const textoDaClinica = String(formData.get("clinica") ?? "").trim();
  let pastaDaClinica = "padrao";
  if (textoDaClinica !== "") {
    const clinicaId = Number(textoDaClinica);
    if (!Number.isInteger(clinicaId) || clinicaId <= 0) {
      return recusar("Clínica inválida.", 400);
    }
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase
      .from("clinicas")
      .select("id, ativa")
      .eq("id", clinicaId)
      .not("id", "in", LISTA_DE_CLIENTES_DE_TESTE)
      .maybeSingle();
    if (error) return recusar("Não deu para conferir a clínica.", 500);
    if (!data || data.ativa !== true) {
      return recusar("Escolha uma clínica ativa.", 400);
    }
    pastaDaClinica = `clinica-${clinicaId}`;
  }

  const caminho = `${PASTA_DE_ARQUIVOS_FOLLOW_UP}/${pastaDaClinica}/${etapa}/${randomUUID()}-${nomeLimpo(arquivo.name)}`;

  const { error: erroDoUpload } = await clienteAdmin.storage
    .from(BUCKET)
    .upload(caminho, arquivo, { contentType: arquivo.type, upsert: false });
  if (erroDoUpload) {
    return recusar(
      `Não deu para enviar o arquivo: ${erroDoUpload.message}`,
      502,
    );
  }

  const {
    data: { publicUrl },
  } = clienteAdmin.storage.from(BUCKET).getPublicUrl(caminho);

  return Response.json({ ok: true, url: publicUrl });
}
