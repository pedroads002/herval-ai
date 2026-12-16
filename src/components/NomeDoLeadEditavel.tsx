"use client";

import { useRef, useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { renomearLead } from "@/lib/acoes/nomeDoLead";

/**
 * O nome do lead no cartão de identidade do chat, com a opção de editar.
 *
 * O nome chega do perfil do WhatsApp e muitas vezes vem errado ou incompleto
 * ("Maria 🌸", "Cliente"); a CRC corrige aqui, no meio da conversa, sem ir à
 * tela de Pacientes. A gravação é de `renomearLead`, que confere sessão, tela e
 * clínica — este componente só cuida do formulário.
 */
export default function NomeDoLeadEditavel({
  leadId,
  nome,
}: {
  leadId: number;
  nome: string;
}) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(nome);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const campoRef = useRef<HTMLInputElement>(null);

  function comecar() {
    setValor(nome);
    setErro(null);
    setEditando(true);
    // O campo só existe depois da renderização.
    setTimeout(() => campoRef.current?.select(), 0);
  }

  function cancelar() {
    setEditando(false);
    setErro(null);
  }

  async function salvar() {
    if (salvando) return;
    setSalvando(true);
    setErro(null);

    try {
      const resultado = await renomearLead(leadId, valor);
      if (!resultado.ok) {
        setErro(resultado.mensagem);
        return;
      }
      setEditando(false);
    } catch {
      setErro("Não deu para falar com o servidor. Tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  if (!editando) {
    return (
      <div className="mt-2.5 flex w-full min-w-0 items-center justify-center gap-1.5">
        <p className="min-w-0 truncate text-center text-sm font-extrabold text-herval-preto">
          {nome}
        </p>
        <button
          type="button"
          onClick={comecar}
          aria-label="Editar nome do lead"
          title="Editar nome do lead"
          className="shrink-0 rounded-full p-1 text-black/40 transition-colors hover:bg-black/5 hover:text-herval-preto"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <form
      className="mt-2.5 w-full"
      onSubmit={(evento) => {
        evento.preventDefault();
        void salvar();
      }}
    >
      <div className="flex items-center gap-1.5">
        <input
          ref={campoRef}
          type="text"
          value={valor}
          maxLength={120}
          autoFocus
          disabled={salvando}
          aria-label="Nome do lead"
          onChange={(evento) => {
            setValor(evento.target.value);
            setErro(null);
          }}
          onKeyDown={(evento) => {
            if (evento.key === "Escape") cancelar();
          }}
          className="min-w-0 flex-1 rounded-controle border border-black/15 bg-herval-branco px-2.5 py-1.5 text-sm font-bold text-herval-preto outline-none transition-colors focus:border-herval-verde focus:ring-2 focus:ring-herval-verde/25 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={salvando}
          aria-label="Salvar nome"
          title="Salvar nome"
          className="shrink-0 rounded-full bg-herval-verde p-1.5 text-herval-preto transition-colors hover:bg-herval-verdeEscuro disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Check className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={cancelar}
          disabled={salvando}
          aria-label="Cancelar edição"
          title="Cancelar"
          className="shrink-0 rounded-full p-1.5 text-black/45 transition-colors hover:bg-black/5 hover:text-herval-preto"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {erro && (
        <p
          role="alert"
          className="mt-2 rounded-controle bg-herval-vermelho/10 px-3 py-2 text-xs font-medium text-herval-preto"
        >
          {erro}
        </p>
      )}
    </form>
  );
}
