"use client";

import { useMemo, useState, useTransition } from "react";
import { Archive, Check, Pencil, Plus, RotateCcw, X, AlertCircle } from "lucide-react";
import {
  LIMITE_NO_PROMPT,
  TIPOS_DE_MEMORIA,
  type ClinicaDaMemoria,
  type ItemDeMemoria,
  type StatusDaMemoria,
} from "@/data/heloMemoria";
import {
  criarMemoria,
  editarMemoria,
  mudarStatusDaMemoria,
} from "@/lib/acoes/heloMemoria";

const campo =
  "w-full rounded-controle border border-black/15 bg-herval-branco px-4 py-3 text-sm text-herval-preto outline-none transition-colors placeholder:text-black/35 focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20";
const botao =
  "inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3.5 py-2 text-xs font-bold text-black/70 transition-colors hover:bg-black/5 disabled:opacity-50";

const ABAS: { valor: StatusDaMemoria; rotulo: string }[] = [
  { valor: "sugerida", rotulo: "Sugeridas" },
  { valor: "aprovada", rotulo: "Aprovadas" },
  { valor: "arquivada", rotulo: "Arquivadas" },
];

type Rascunho = {
  id: number | null;
  tipo: string;
  clinica_id: string;
  titulo: string;
  texto: string;
  exemplo: string;
};

const VAZIO: Rascunho = { id: null, tipo: "boa_pratica", clinica_id: "", titulo: "", texto: "", exemplo: "" };

export default function GerenciadorMemoriaHelo({
  itensIniciais,
  clinicas,
  falha,
}: {
  itensIniciais: ItemDeMemoria[];
  clinicas: ClinicaDaMemoria[];
  falha: string | null;
}) {
  const [itens, setItens] = useState(itensIniciais);
  const [aba, setAba] = useState<StatusDaMemoria>(
    itensIniciais.some((i) => i.status === "sugerida") ? "sugerida" : "aprovada",
  );
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();

  const nomeDaClinica = (id: number | null) =>
    id === null ? "Todas as clínicas" : (clinicas.find((c) => c.id === id)?.nome ?? `Clínica ${id}`);

  const contagem = (s: StatusDaMemoria) => itens.filter((i) => i.status === s).length;

  // Quantas aprovadas valem para cada alcance (a Helô lê no máximo LIMITE_NO_PROMPT).
  const estouros = useMemo(() => {
    const aprovadas = itens.filter((i) => i.status === "aprovada");
    const globais = aprovadas.filter((i) => i.clinicaId === null).length;
    const porClinica = new Map<number, number>();
    for (const i of aprovadas) {
      if (i.clinicaId !== null) porClinica.set(i.clinicaId, (porClinica.get(i.clinicaId) ?? 0) + 1);
    }
    const lista: { nome: string; total: number }[] = [];
    if (globais > LIMITE_NO_PROMPT) lista.push({ nome: "Todas as clínicas", total: globais });
    for (const [id, n] of porClinica) {
      if (globais + n > LIMITE_NO_PROMPT) lista.push({ nome: nomeDaClinica(id), total: globais + n });
    }
    return lista;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itens, clinicas]);

  if (falha) {
    return (
      <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
        <p className="text-sm font-bold text-herval-preto">Não deu para carregar a memória.</p>
        <p className="mt-1 text-sm font-medium text-black/60">{falha}</p>
      </div>
    );
  }

  function trocar(id: number, status: StatusDaMemoria) {
    const f = new FormData();
    f.set("id", String(id));
    f.set("status", status);
    setErro("");
    iniciar(async () => {
      const r = await mudarStatusDaMemoria(f);
      if (!r.ok || !r.item) return setErro(r.mensagem);
      setItens((a) => a.map((i) => (i.id === id ? (r.item as ItemDeMemoria) : i)));
    });
  }

  function salvar() {
    if (!rascunho) return;
    const f = new FormData();
    for (const [k, v] of Object.entries(rascunho)) if (k !== "id") f.set(k, String(v));
    if (rascunho.id !== null) f.set("id", String(rascunho.id));
    setErro("");
    iniciar(async () => {
      const r = rascunho.id === null ? await criarMemoria(f) : await editarMemoria(f);
      if (!r.ok || !r.item) return setErro(r.mensagem);
      const novo = r.item;
      setItens((a) => (rascunho.id === null ? [novo, ...a] : a.map((i) => (i.id === novo.id ? novo : i))));
      setRascunho(null);
      if (rascunho.id === null) setAba("aprovada");
    });
  }

  const visiveis = itens.filter((i) => i.status === aba);

  return (
    <div className="space-y-6">
      {estouros.length > 0 && (
        <div className="flex items-start gap-3 rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-4 text-sm font-medium text-black/70">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            A Helô lê no máximo {LIMITE_NO_PROMPT} entradas por conversa.{" "}
            {estouros.map((e) => `${e.nome}: ${e.total} aprovadas`).join("; ")}.
            Arquive alguma antes de aprovar mais, senão parte do que você aprovou não será lida.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {ABAS.map((a) => (
          <button
            key={a.valor}
            type="button"
            onClick={() => setAba(a.valor)}
            aria-pressed={aba === a.valor}
            className={[
              "rounded-full px-4 py-2 text-sm font-bold transition-colors",
              aba === a.valor ? "bg-herval-verde text-herval-preto" : "border border-black/15 text-black/60 hover:bg-black/5",
            ].join(" ")}
          >
            {a.rotulo} ({contagem(a.valor)})
          </button>
        ))}
        <button type="button" className={`${botao} ml-auto`} onClick={() => { setErro(""); setRascunho({ ...VAZIO }); }}>
          <Plus className="h-3.5 w-3.5" /> Nova entrada
        </button>
      </div>

      {erro && (
        <p className="rounded-controle border border-black/20 px-4 py-3 text-xs font-bold text-herval-preto">{erro}</p>
      )}

      {rascunho && (
        <div className="space-y-4 rounded-card border border-black/10 bg-herval-branco p-5 shadow-card md:p-8">
          <h2 className="text-base font-extrabold text-herval-preto">
            {rascunho.id === null ? "Nova entrada (já nasce aprovada)" : "Editar entrada"}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <select className={campo} value={rascunho.tipo} onChange={(e) => setRascunho({ ...rascunho, tipo: e.target.value })}>
              {TIPOS_DE_MEMORIA.map((t) => (
                <option key={t.valor} value={t.valor}>{t.rotulo}</option>
              ))}
            </select>
            <select className={campo} value={rascunho.clinica_id} onChange={(e) => setRascunho({ ...rascunho, clinica_id: e.target.value })}>
              <option value="">Todas as clínicas</option>
              {clinicas.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
          </div>
          <input className={campo} placeholder="Título" value={rascunho.titulo} onChange={(e) => setRascunho({ ...rascunho, titulo: e.target.value })} />
          <textarea className={campo} rows={4} placeholder="Texto que a Helô vai ler (sem nome de paciente)" value={rascunho.texto} onChange={(e) => setRascunho({ ...rascunho, texto: e.target.value })} />
          <textarea className={campo} rows={2} placeholder="Exemplo (opcional, não vai para o prompt)" value={rascunho.exemplo} onChange={(e) => setRascunho({ ...rascunho, exemplo: e.target.value })} />
          <div className="flex gap-3">
            <button type="button" disabled={pendente} onClick={salvar} className="inline-flex items-center gap-2 rounded-full bg-herval-verde px-5 py-3 text-sm font-extrabold text-herval-preto disabled:opacity-60">
              <Check className="h-4 w-4" /> {pendente ? "Salvando…" : "Salvar"}
            </button>
            <button type="button" className={botao} onClick={() => setRascunho(null)}>
              <X className="h-3.5 w-3.5" /> Cancelar
            </button>
          </div>
        </div>
      )}

      {visiveis.length === 0 ? (
        <p className="rounded-card border border-black/10 bg-herval-branco px-5 py-8 text-center text-sm font-medium text-black/55">
          {aba === "sugerida" ? "Nenhuma sugestão esperando você." : "Nada por aqui."}
        </p>
      ) : (
        <ul className="space-y-4">
          {visiveis.map((i) => (
            <li key={i.id} className="rounded-card border border-black/10 bg-herval-branco p-5 shadow-card">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-black/45">
                <span>{TIPOS_DE_MEMORIA.find((t) => t.valor === i.tipo)?.rotulo ?? i.tipo}</span>
                <span>·</span>
                <span>{nomeDaClinica(i.clinicaId)}</span>
                <span>·</span>
                <span>origem: {i.origem}</span>
              </div>
              <h3 className="mt-2 text-sm font-extrabold text-herval-preto">{i.titulo}</h3>
              <p className="mt-1 whitespace-pre-line text-sm font-medium text-black/70">{i.texto}</p>
              {i.exemplo && (
                <p className="mt-2 whitespace-pre-line rounded-controle bg-black/5 px-3 py-2 text-xs font-medium text-black/60">
                  Exemplo: {i.exemplo}
                </p>
              )}
              {i.status === "aprovada" && i.aprovadoPor && (
                <p className="mt-2 text-[11px] font-medium text-black/40">
                  Aprovada por {i.aprovadoPor}
                  {i.aprovadoEm ? ` em ${new Date(i.aprovadoEm).toLocaleDateString("pt-BR")}` : ""}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {i.status !== "aprovada" && (
                  <button type="button" disabled={pendente} className={botao} onClick={() => trocar(i.id, "aprovada")}>
                    <Check className="h-3.5 w-3.5" /> Aprovar
                  </button>
                )}
                {i.status === "sugerida" && (
                  <button type="button" disabled={pendente} className={botao} onClick={() => trocar(i.id, "arquivada")}>
                    <Archive className="h-3.5 w-3.5" /> Arquivar
                  </button>
                )}
                {i.status === "aprovada" && (
                  <button type="button" disabled={pendente} className={botao} onClick={() => trocar(i.id, "arquivada")}>
                    <Archive className="h-3.5 w-3.5" /> Arquivar
                  </button>
                )}
                {i.status === "arquivada" && (
                  <button type="button" disabled={pendente} className={botao} onClick={() => trocar(i.id, "sugerida")}>
                    <RotateCcw className="h-3.5 w-3.5" /> Voltar para sugeridas
                  </button>
                )}
                <button
                  type="button"
                  className={botao}
                  onClick={() => {
                    setErro("");
                    setRascunho({ id: i.id, tipo: i.tipo, clinica_id: i.clinicaId === null ? "" : String(i.clinicaId), titulo: i.titulo, texto: i.texto, exemplo: i.exemplo ?? "" });
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" /> Editar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
