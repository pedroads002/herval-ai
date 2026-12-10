import Cabecalho from "@/components/Cabecalho";
import IntegracaoWhatsapp from "@/components/IntegracaoWhatsapp";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import {
  carregarAutorizacao,
  ehOperacaoUnica,
  operacaoAtivaDoUsuario,
} from "@/lib/autorizacao";
import { redirect } from "next/navigation";

/**
 * Conexão de WhatsApp da própria clínica, via QR Code (Evolution API).
 *
 * Mesma tranca das outras telas do cliente: sem sessão, cai no login; sem ser
 * cliente_admin/cliente_operacional/colaborador_crc (`ehOperacaoUnica`), cai
 * na Visão Geral. O status inicial é lido aqui, direto pela RLS de
 * `integracoes_whatsapp` — o polling de atualização vive no componente de
 * cliente (`IntegracaoWhatsapp`), que chama `/api/integracao/whatsapp/status`.
 */
export default async function PaginaWhatsapp() {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) redirect("/login");
  if (!ehOperacaoUnica(autorizacao)) redirect("/visao-geral");

  const clinicaId = operacaoAtivaDoUsuario(autorizacao);

  const supabase = await criarClienteServidor();
  const { data } =
    clinicaId === null
      ? { data: null }
      : await supabase
          .from("integracoes_whatsapp")
          .select(
            "status, numero_conectado, qr_code_base64, qr_expira_em, conectado_em, erro_mensagem",
          )
          .eq("clinica_id", clinicaId)
          .maybeSingle();

  return (
    <>
      <Cabecalho
        titulo="WhatsApp"
        descricao="Conecte, reconecte ou desconecte o WhatsApp da sua clínica."
      />
      <IntegracaoWhatsapp
        inicial={{
          status:
            (data?.status as
              | "desconectado"
              | "preparando"
              | "aguardando_qr"
              | "qr_expirado"
              | "conectando"
              | "conectado"
              | "erro"
              | undefined) ?? "desconectado",
          numeroConectado: data?.numero_conectado ?? null,
          qrCodeBase64: data?.qr_code_base64 ?? null,
          qrExpiraEm: data?.qr_expira_em ?? null,
          conectadoEm: data?.conectado_em ?? null,
          erroMensagem: data?.erro_mensagem ?? null,
        }}
      />
    </>
  );
}
