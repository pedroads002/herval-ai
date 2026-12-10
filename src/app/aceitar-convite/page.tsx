"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import LogoHerval from "@/components/LogoHerval";
import Rodape from "@/components/Rodape";
import { criarClienteNavegador } from "@/lib/supabase/navegador";

/**
 * Onde o link do convite de `colaborador_crc` cai (`auth.admin.inviteUserByEmail`,
 * em `/api/admin/colaboradores/criar`, com `redirectTo` apontando para cá).
 *
 * Sem SMTP próprio configurado no Supabase, o modelo de e-mail "Invite user"
 * não pode ser customizado (nem o botão "Source" do editor funciona) — então
 * o link usa sempre `{{ .ConfirmationURL }}` padrão, que passa pelo servidor
 * de Auth do próprio Supabase e só depois redireciona para cá com a sessão
 * no FRAGMENTO da URL (depois do `#`): `#access_token=...&refresh_token=...
 * &type=invite`. Fragmento nunca chega ao servidor (mesma regra do navegador
 * já documentada em `app/confirmar-email/page.tsx`) — por isso esta tela
 * precisa ser cliente, e não uma Server Component ou Route Handler.
 *
 * Diferente do autocadastro de cliente (`/convite/[token]`, sistema próprio
 * com token e código de acesso) e da confirmação de e-mail
 * (`/confirmar-email`, que só confirma e manda pro login, porque a senha já
 * existe desde o `signUp`): aqui a pessoa ainda não tem senha nenhuma — o
 * convite é a ÚNICA forma de criar a primeira sessão. Por isso grava a
 * sessão de verdade (`setSession`) e manda para `/redefinir-senha`, que já
 * existe e só olha se há sessão, não o motivo dela.
 */
export default function PaginaAceitarConvite() {
  const router = useRouter();
  const [erro, setErro] = useState(false);

  useEffect(() => {
    async function confirmarConvite() {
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

    void confirmarConvite();
  }, [router]);

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#F7F7F7] px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center gap-3 text-center">
          <LogoHerval className="h-24 w-24 rounded-card p-2.5" />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-herval-preto">
              {erro ? "Link não vale mais" : "Confirmando convite..."}
            </h1>
            <p className="mt-1 text-sm font-medium text-black/55">
              {erro
                ? "Peça um novo convite para quem cuida da sua conta na Herval."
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
