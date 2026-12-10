"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Send, UserPlus } from "lucide-react";
import { Cartao, Campo, botaoPrincipal, useValores } from "@/components/cadastro/comuns";

/**
 * Convida um novo `colaborador_crc` — equipe interna da Herval Marketing,
 * nunca atendente de clínica.
 *
 * Diferente de `AcessoDoCliente`/`ConvidarColaborador`: a rota
 * (`/api/admin/colaboradores/criar`) convida por e-mail direto pelo Supabase
 * Auth (`inviteUserByEmail`), que já manda o e-mail — não devolve link nem
 * código para copiar, só confirma que o convite saiu. A pessoa entra para a
 * lista de colaboradores já sem clínica nenhuma; vincular é a ação seguinte,
 * na própria linha dela.
 */
export default function ConvidarColaboradorCrc() {
  const router = useRouter();
  const { valores, mudar } = useValores({ email: "" });
  const [estado, setEstado] = useState<
    | { situacao: "ocioso" }
    | { situacao: "enviando" }
    | { situacao: "erro"; motivo: string }
    | { situacao: "enviado" }
  >({ situacao: "ocioso" });

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    setEstado({ situacao: "enviando" });

    const resposta = await fetch("/api/admin/colaboradores/criar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: valores.email }),
    }).catch(() => null);

    const corpo = await resposta?.json().catch(() => null);

    if (!resposta || !corpo?.ok) {
      setEstado({
        situacao: "erro",
        motivo: corpo?.motivo || "Não deu para enviar o convite. Tente de novo.",
      });
      return;
    }

    setEstado({ situacao: "enviado" });
    mudar("email", "");
    router.refresh();
  }

  return (
    <Cartao titulo="Convidar colaborador">
      <p className="mb-5 max-w-2xl text-sm font-medium text-black/55">
        Convida alguém da equipe da Herval Marketing a entrar como CRC. A
        pessoa recebe um e-mail do Supabase para definir a senha — por padrão
        ela não vê nenhuma clínica ainda; vincule em &ldquo;Quem já foi
        convidado&rdquo;, depois que ela aparecer na lista.
      </p>

      <form onSubmit={enviar} className="flex flex-wrap items-end gap-4">
        <div className="min-w-64 flex-1">
          <Campo
            nome="email"
            etiqueta="E-mail"
            tipo="email"
            valores={valores}
            aoMudar={mudar}
            obrigatorio
            exemplo="Ex.: ana@hervalmarketing.com.br"
            autoCompletar="email"
          />
        </div>
        <button
          type="submit"
          disabled={estado.situacao === "enviando" || valores.email.trim() === ""}
          className={botaoPrincipal}
        >
          {estado.situacao === "enviando" ? (
            <Send className="h-4 w-4" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          {estado.situacao === "enviando" ? "Enviando…" : "Convidar"}
        </button>
      </form>

      {estado.situacao === "erro" && (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-controle bg-herval-vermelho/10 px-3.5 py-3 text-sm font-medium text-herval-vermelho"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {estado.motivo}
        </p>
      )}

      {estado.situacao === "enviado" && (
        <p className="mt-4 text-sm font-bold text-herval-verdeEscuro">
          Convite enviado. A pessoa aparece na lista abaixo assim que
          completar o próprio cadastro.
        </p>
      )}
    </Cartao>
  );
}
