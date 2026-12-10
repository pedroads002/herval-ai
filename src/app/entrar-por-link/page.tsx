"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import LogoHerval from "@/components/LogoHerval";
import Rodape from "@/components/Rodape";
import { criarClienteNavegador } from "@/lib/supabase/navegador";

/**
 * Onde cai qualquer link de e-mail do Supabase Auth que precisa criar sessão
 * sem senha: o convite de `colaborador_crc` (`auth.admin.inviteUserByEmail`,
 * em `/api/admin/colaboradores/criar`) e "esqueci minha senha"
 * (`resetPasswordForEmail`, em `FormularioEsqueciSenha.tsx`) — os dois com
 * `redirectTo` apontando para cá.
 *
 * Sem SMTP próprio configurado no Supabase, NENHUM modelo de e-mail pode ser
 * customizado (nem "Invite user" nem "Reset Password" — o editor trava igual
 * nos dois, botão "Source" incluso). Então o link usa sempre
 * `{{ .ConfirmationURL }}` padrão, que passa pelo servidor de Auth do próprio
 * Supabase e só depois redireciona para cá com a sessão no FRAGMENTO da URL
 * (depois do `#`): `#access_token=...&refresh_token=...&type=invite` ou
 * `&type=recovery`. Fragmento nunca chega ao servidor (mesma regra do
 * navegador já documentada em `app/confirmar-email/page.tsx`) — por isso
 * esta tela precisa ser cliente, e não uma Server Component ou Route
 * Handler; e por isso `/api/recuperar-senha` (que lê `token_hash` da QUERY,
 * não do fragmento) nunca vai receber nada enquanto o template não puder ser
 * customizado — fica como reforço, sem custo, caso isso mude no futuro.
 *
 * Diferente do autocadastro de cliente (`/convite/[token]`, sistema próprio
 * com token e código de acesso) e da confirmação de e-mail
 * (`/confirmar-email`, que só confirma e manda pro login, porque a senha já
 * existe desde o `signUp`): aqui a pessoa pode não ter senha nenhuma ainda —
 * o link é a ÚNICA forma de criar a primeira sessão. Por isso grava a sessão
 * de verdade (`setSession`) e manda para `/redefinir-senha`, que já existe e
 * só olha se há sessão, não o motivo dela — serve tanto para quem está
 * entrando pela primeira vez quanto para quem está recuperando a senha.
 */
export default function PaginaEntrarPorLink() {
  const router = useRouter();
  const [erro, setErro] = useState(false);

  useEffect(() => {
    async function confirmarSessao() {
      const parametros = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const accessToken = parametros.get("access_token");
      const refreshToken = parametros.get("refresh_token");

      if (!accessToken || !refreshToken) {
        setErro(true);
        return;
      }

      const supabase = criarClienteNavegador();
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });

      if (error) {
        setErro(true);
        return;
      }
      router.replace("/redefinir-senha");
    }

    void confirmarSessao();
  }, [router]);

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#F7F7F7] px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center gap-3 text-center">
          <LogoHerval className="h-24 w-24 rounded-card p-2.5" />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-herval-preto">
              {erro ? "Link não vale mais" : "Confirmando..."}
            </h1>
            <p className="mt-1 text-sm font-medium text-black/55">
              {erro
                ? "Peça um novo link (convite ou recuperação de senha) para quem cuida da sua conta na Herval."
                : "Só um instante."}
            </p>
          </div>
        </div>

        <div className="rounded-card bg-herval-branco p-7 shadow-card">
          {erro ? (
            <p className="flex items-start gap-2 text-sm font-bold text-herval-preto">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Este link expirou, já foi usado, ou o endereço está incompleto.
            </p>
          ) : (
            <div className="flex items-center justify-center gap-2 py-4 text-sm font-medium text-black/55">
              <Loader2 className="h-4 w-4 animate-spin" />
              Preparando sua conta...
            </div>
          )}
        </div>

        <Rodape className="mt-4" />
      </div>
    </main>
  );
}
