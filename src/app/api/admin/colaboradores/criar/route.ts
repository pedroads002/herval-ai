import { carregarAutorizacao, ehHervalAdmin, PAPEIS } from "@/lib/autorizacao";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { origemDaRequisicao } from "@/lib/convites";

/**
 * Cria um `colaborador_crc` — CRC interno da Herval Marketing, nunca
 * atendente de clínica. Identidade global, igual a `herval_admin`:
 * `clinica_id` sempre `null` em `autorizacoes` (garantido também pelo CHECK
 * `autorizacoes_operacao_coerente`). As clínicas que ele atende não nascem
 * aqui — vêm depois, uma a uma, pela rota `vincular-clinica`.
 *
 * Só a Herval cria. Mesmo padrão de `provisionar-cliente`: convite por
 * e-mail via Supabase Auth (`service_role`), e se a linha de `autorizacoes`
 * falhar, o usuário recém-criado é desfeito — nunca sobra conta sem papel.
 *
 * `redirectTo: .../aceitar-convite` (com o domínio certo via
 * `origemDaRequisicao`, mesma função que já corrige o link de convite de
 * cliente): sem essa opção, o Supabase manda para a Site URL configurada no
 * projeto, que pode nem ser este domínio. `/aceitar-convite` é quem lê a
 * sessão do fragmento da URL e manda para `/redefinir-senha` definir a
 * primeira senha — ver o comentário lá para o porquê de ser fragmento e
 * não `token_hash` na query.
 */

type Corpo = {
  email?: unknown;
};

function recusar(motivo: string, status: number) {
  return Response.json({ ok: false, motivo }, { status });
}

const EMAIL_RAZOAVEL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) return recusar("Sessão expirada.", 401);

  if (!ehHervalAdmin(autorizacao)) {
    return recusar("Acesso não autorizado.", 403);
  }

  const clienteAdmin = criarClienteAdmin();
  if (!clienteAdmin) {
    return recusar(
      "Provisionamento não está configurado neste ambiente (falta SUPABASE_SERVICE_ROLE_KEY).",
      503,
    );
  }

  const corpo = (await request.json().catch(() => null)) as Corpo | null;
  if (!corpo) return recusar("Corpo do pedido inválido.", 400);

  const email = typeof corpo.email === "string" ? corpo.email.trim() : "";
  if (!EMAIL_RAZOAVEL.test(email)) {
    return recusar("E-mail inválido.", 400);
  }

  const { data: convite, error: erroDoConvite } =
    await clienteAdmin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${origemDaRequisicao(request)}/aceitar-convite`,
    });

  if (erroDoConvite || !convite?.user) {
    return recusar(
      erroDoConvite?.message?.includes("already been registered")
        ? "Este e-mail já tem conta no sistema."
        : "Não deu para criar o usuário.",
      409,
    );
  }

  const usuarioId = convite.user.id;

  const { error: erroDaAutorizacao } = await clienteAdmin
    .from("autorizacoes")
    .insert({
      usuario_id: usuarioId,
      papel: PAPEIS.COLABORADOR_CRC,
      clinica_id: null,
      criado_por: autorizacao.usuarioId,
    });

  if (erroDaAutorizacao) {
    await clienteAdmin.auth.admin.deleteUser(usuarioId).catch(() => {});
    return recusar("Não deu para registrar a autorização. Nada foi criado.", 500);
  }

  return Response.json({
    ok: true,
    usuarioId,
    email,
  });
}
