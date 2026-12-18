"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, Archive, Pencil, Plus, RotateCcw, X } from "lucide-react";
import {
  arquivarItem,
  restaurarItem,
  salvarRegra,
} from "@/lib/acoes/memoriaHelo";
import { RESULTADO_INICIAL } from "@/lib/acoes/resultadoDoCadastro";
import {
  LIMITE_DE_REGRAS_GERAIS,
  LIMITE_DE_REGRAS_PROPRIAS,
  type DadosDaMemoria,
  type ItemDeMemoria,
  type StatusDaMemoria,
  type TipoDeMemoria,
} from "@/data/memoriaHelo";

const campoBase =
  "w-full rounded-controle border border-black/15 bg-herval-branco px-4 py-3 text-sm text-herval-preto outline-none transition-colors placeholder:text-black/35 focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20";

const botaoLinha =
  "inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3.5 py-2 text-xs font-bold text-black/70 transition-colors disabled:opacity-50";

const botaoPrincipal =
  "inline-flex items-center gap-1.5 rounded-full bg-herval-verde px-4 py-2 text-xs font-bold text-herval-branco transition-opacity disabled:opacity-50";

const ROTULO_DO_TIPO: Record<TipoDeMemoria, string> = {
  boa_pratica: "Boa prática",
  erro_a_evitar: "Erro a evitar",
  exemplo: "Exemplo",
  objecao: "Objeção",
  fato_clinica: "Fato da clínica",
  pergunta_frequente: "Pergunta frequente",
};

const ROTULO_DO_SINAL: Record<string, string> = {
  compareceu: "A Helô agendou e o paciente compareceu",
  faltou: "A Helô agendou e o paciente faltou",
  repeticao_barrada: "A Helô repetiu a mesma resposta mais de uma vez",
};

type Aba = "em_uso" | "revisar" | "arquivadas";

type Rascunho = {
  /** `null` = regra nova do zero. */
  id: number | null;
  titulo: string;
  texto: string;
  tipo: TipoDeMemoria;
  escopo: string;
  /** Quando já está em uso, salvar não muda o status. */
  jaEmUso: boolean;
};

function dataCurta(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

/**
 * Tela da Herval para curar a memória da Helô (`helo_memoria`).
 *
 * A leitura da Helô pega até 6 regras gerais e até 6 próprias por clínica,
 * iguais para todas, então a tela mostra as vagas de cada clínica e o banco
 * recusa aprovar além do limite.
 * Depois de gravar, `router.refresh()` relê a página: a lista sempre vem do
 * banco, sem cópia local para dessincronizar.
 */
export default function GerenciadorMemoriaHelo({
  dados,
}: {
  dados: DadosDaMemoria;
}) {
  const router = useRouter();
  const [pendente, iniciarTransicao] = useTransition();
  const [aba, setAba] = useState<Aba>("em_uso");
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [confirmaGlobal, setConfirmaGlobal] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const { itens, clinicas, falha } = dados;

  const nomeDaClinica = (id: number | null) =>
    id === null
      ? "Todas as clínicas"
      : (clinicas.find((c) => c.id === id)?.nome ?? `Clínica ${id}`);

  const emUso = itens.filter((i) => i.status === "aprovada");
  const aRevisar = itens.filter((i) => i.status === "sugerida");
  const arquivadas = itens.filter((i) => i.status === "arquivada");

  const globaisEmUso = emUso.filter((i) => i.clinicaId === null).length;
  // Vagas de TODAS as clínicas, no mesmo formato: nenhuma fica de fora só por
  // não ter regra própria ainda.
  const vagasPorClinica = clinicas.map((c) => ({
    ...c,
    proprias: emUso.filter((i) => i.clinicaId === c.id).length,
  }));
  const geraisAcimaDoLimite = Math.max(
    0,
    globaisEmUso - LIMITE_DE_REGRAS_GERAIS,
  );

  if (falha) {
    return (
      <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
        <p className="text-sm font-bold text-herval-preto">
          Não deu para carregar a memória.
        </p>
        <p className="mt-1 text-sm font-medium text-black/60">{falha}</p>
      </div>
    );
  }

  function abrirEditor(item: ItemDeMemoria | null) {
    setErro("");
    setAviso("");
    setConfirmaGlobal(false);
    setRascunho(
      item
        ? {
            id: item.id,
            titulo: item.status === "sugerida" ? "" : item.titulo,
            texto: item.status === "sugerida" ? "" : item.texto,
            tipo: item.tipo,
            escopo:
              item.clinicaId === null ? "global" : `clinica:${item.clinicaId}`,
            jaEmUso: item.status === "aprovada",
          }
        : {
            id: null,
            titulo: "",
            texto: "",
            tipo: "boa_pratica",
            escopo: clinicas[0] ? `clinica:${clinicas[0].id}` : "global",
            jaEmUso: false,
          },
    );
  }

  function gravar(emUsoAgora: boolean) {
    if (!rascunho) return;
    const formData = new FormData();
    if (rascunho.id !== null) formData.set("id", String(rascunho.id));
    formData.set("titulo", rascunho.titulo);
    formData.set("texto", rascunho.texto);
    formData.set("tipo", rascunho.tipo);
    formData.set("escopo", rascunho.escopo);
    formData.set("em_uso", emUsoAgora ? "1" : "0");
    if (confirmaGlobal) formData.set("confirma_global", "1");

    iniciarTransicao(async () => {
      const resultado = await salvarRegra(RESULTADO_INICIAL, formData);
      if (!resultado.ok) {
        setErro(resultado.mensagem);
        return;
      }
      setRascunho(null);
      setErro("");
      setAviso(resultado.mensagem);
      router.refresh();
    });
  }

  function mudar(acao: typeof arquivarItem, id: number) {
    const formData = new FormData();
    formData.set("id", String(id));
    iniciarTransicao(async () => {
      const resultado = await acao(RESULTADO_INICIAL, formData);
      if (!resultado.ok) {
        setAviso("");
        setErro(resultado.mensagem);
        return;
      }
      setErro("");
      setAviso(resultado.mensagem);
      router.refresh();
    });
  }

  const tamanho = rascunho ? rascunho.titulo.length + rascunho.texto.length : 0;

  const abas: { id: Aba; rotulo: string; n: number }[] = [
    { id: "em_uso", rotulo: "Em uso", n: emUso.length },
    { id: "revisar", rotulo: "Para revisar", n: aRevisar.length },
    { id: "arquivadas", rotulo: "Arquivadas", n: arquivadas.length },
  ];

  const lista: Record<Aba, ItemDeMemoria[]> = {
    em_uso: emUso,
    revisar: aRevisar,
    arquivadas,
  };

  return (
    <div className="space-y-5">
      <div className="rounded-card border border-black/10 bg-herval-branco px-5 py-4">
        <p className="text-sm font-bold text-herval-preto">
          Vagas: a Helô lê até {LIMITE_DE_REGRAS_GERAIS} regras gerais e até{" "}
          {LIMITE_DE_REGRAS_PROPRIAS} regras próprias de cada clínica
        </p>
        <p className="mt-1 text-sm font-medium text-black/60">
          O limite é o mesmo para todas as clínicas. Regras gerais em uso:{" "}
          {globaisEmUso} de {LIMITE_DE_REGRAS_GERAIS}
          {globaisEmUso >= LIMITE_DE_REGRAS_GERAIS && (
            <span className="ml-2 font-bold text-herval-vermelho">cheio</span>
          )}
        </p>
        {geraisAcimaDoLimite > 0 && (
          <p className="mt-1 text-sm font-bold text-herval-vermelho">
            Atenção: há {geraisAcimaDoLimite} regra
            {geraisAcimaDoLimite > 1 ? "s" : ""} geral
            {geraisAcimaDoLimite > 1 ? "is" : ""} acima do limite. A Helô só lê
            as {LIMITE_DE_REGRAS_GERAIS} primeiras da lista. Arquive{" "}
            {geraisAcimaDoLimite} antes de reativar a Helô.
          </p>
        )}
        {vagasPorClinica.length > 0 && (
          <ul className="mt-2 space-y-0.5 text-sm font-medium text-black/70">
            {vagasPorClinica.map((c) => (
              <li key={c.id}>
                {c.nome}: {c.proprias} de {LIMITE_DE_REGRAS_PROPRIAS} regras
                próprias
                {c.proprias >= LIMITE_DE_REGRAS_PROPRIAS && (
                  <span className="ml-2 font-bold text-herval-vermelho">
                    cheio
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {(erro || aviso) && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-card border px-4 py-3 text-sm font-medium ${
            erro
              ? "border-herval-vermelho/30 bg-herval-vermelho/5 text-herval-preto"
              : "border-herval-verde/30 bg-herval-verde/5 text-herval-preto"
          }`}
        >
          {erro && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>{erro || aviso}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist">
          {abas.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={aba === a.id}
              onClick={() => setAba(a.id)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                aba === a.id
                  ? "bg-herval-verde text-herval-branco"
                  : "border border-black/15 text-black/70"
              }`}
            >
              {a.rotulo} ({a.n})
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => abrirEditor(null)}
          className={botaoLinha}
        >
          <Plus className="h-3.5 w-3.5" /> Nova regra
        </button>
      </div>

      {rascunho && (
        <div className="space-y-4 rounded-card border border-herval-verde/40 bg-herval-branco px-5 py-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-herval-preto">
              {rascunho.id === null
                ? "Nova regra"
                : rascunho.jaEmUso
                  ? "Editar regra em uso"
                  : "Escrever a regra"}
            </p>
            <button
              type="button"
              onClick={() => setRascunho(null)}
              aria-label="Fechar editor"
              className="text-black/50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-black/70">
              Tipo
              <select
                className={`${campoBase} mt-1`}
                value={rascunho.tipo}
                onChange={(e) =>
                  setRascunho({
                    ...rascunho,
                    tipo: e.target.value as TipoDeMemoria,
                  })
                }
              >
                {Object.entries(ROTULO_DO_TIPO).map(([valor, rotulo]) => (
                  <option key={valor} value={valor}>
                    {rotulo}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-black/70">
              Vale para
              <select
                className={`${campoBase} mt-1`}
                value={rascunho.escopo}
                onChange={(e) => {
                  setConfirmaGlobal(false);
                  setRascunho({ ...rascunho, escopo: e.target.value });
                }}
              >
                {clinicas.map((c) => (
                  <option key={c.id} value={`clinica:${c.id}`}>
                    Só {c.nome}
                  </option>
                ))}
                <option value="global">Todas as clínicas</option>
              </select>
            </label>
          </div>

          <label className="block text-xs font-bold text-black/70">
            Título (só para você achar a regra depois)
            <input
              className={`${campoBase} mt-1`}
              value={rascunho.titulo}
              maxLength={80}
              onChange={(e) =>
                setRascunho({ ...rascunho, titulo: e.target.value })
              }
            />
          </label>

          <label className="block text-xs font-bold text-black/70">
            Regra, como a Helô vai ler ({rascunho.texto.length} de 280)
            <textarea
              className={`${campoBase} mt-1 min-h-24`}
              value={rascunho.texto}
              maxLength={280}
              onChange={(e) =>
                setRascunho({ ...rascunho, texto: e.target.value })
              }
            />
          </label>

          {rascunho.escopo === "global" && (
            <label className="flex items-start gap-2 text-sm font-medium text-herval-preto">
              <input
                type="checkbox"
                className="mt-1"
                checked={confirmaGlobal}
                onChange={(e) => setConfirmaGlobal(e.target.checked)}
              />
              Confirmo que vale para todas as clínicas (cada clínica tem
              necessidades diferentes).
            </label>
          )}

          <p className="text-xs font-medium text-black/55">
            Custo: cerca de {Math.ceil(tamanho / 4)} tokens a mais em cada
            resposta. Não pode contrariar o prompt: palavras como
            &quot;grátis&quot; ou &quot;bloqueado&quot; são recusadas.
          </p>

          <div className="flex flex-wrap gap-2">
            {rascunho.jaEmUso ? (
              <button
                type="button"
                disabled={pendente}
                onClick={() => gravar(false)}
                className={botaoPrincipal}
              >
                Salvar alterações
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={pendente}
                  onClick={() => gravar(true)}
                  className={botaoPrincipal}
                >
                  Aprovar e colocar em uso
                </button>
                <button
                  type="button"
                  disabled={pendente}
                  onClick={() => gravar(false)}
                  className={botaoLinha}
                >
                  Salvar sem usar ainda
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <ul className="space-y-3">
        {lista[aba].length === 0 && (
          <li className="rounded-card border border-black/10 px-5 py-6 text-sm font-medium text-black/55">
            Nada aqui.
          </li>
        )}
        {lista[aba].map((item) => (
          <li
            key={item.id}
            className="rounded-card border border-black/10 bg-herval-branco px-5 py-4"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-black/55">
              <span className="rounded-full bg-black/5 px-2.5 py-1">
                {ROTULO_DO_TIPO[item.tipo]}
              </span>
              <span className="rounded-full bg-black/5 px-2.5 py-1">
                {nomeDaClinica(item.clinicaId)}
              </span>
              {item.status === "aprovada" && item.aprovadoPor && (
                <span>
                  aprovada por {item.aprovadoPor} em{" "}
                  {dataCurta(item.aprovadoEm)}
                </span>
              )}
            </div>

            <p className="mt-2 text-sm font-bold text-herval-preto">
              {item.titulo}
            </p>

            {item.status === "sugerida" ? (
              <div className="mt-1 space-y-1 text-sm font-medium text-black/65">
                <p>
                  Pista automática
                  {item.sinal
                    ? `: ${ROTULO_DO_SINAL[item.sinal] ?? item.sinal}`
                    : ""}
                  . Ainda não é uma regra: leia a conversa e escreva o que
                  funcionou (ou o que evitar).
                </p>
                {item.leadId !== null && (
                  <p>
                    <Link
                      href={`/atendimento/${item.leadId}`}
                      className="font-bold text-herval-verde underline"
                    >
                      Ver a conversa do lead {item.leadId}
                    </Link>
                    {item.auditor && item.auditor.media !== null && (
                      <span>
                        {" "}
                        · auditor: nota {item.auditor.media.toFixed(1)}
                        {item.auditor.classe ? ` (${item.auditor.classe})` : ""}
                        {item.auditor.falhas > 0
                          ? `, ${item.auditor.falhas} falha(s) crítica(s)`
                          : ""}
                      </span>
                    )}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-1 text-sm font-medium text-black/65">
                {item.texto}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {item.status === "aprovada" && (
                <>
                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => abrirEditor(item)}
                    className={botaoLinha}
                  >
                    <Pencil className="h-3.5 w-3.5" /> Editar
                  </button>
                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => mudar(arquivarItem, item.id)}
                    className={botaoLinha}
                  >
                    <Archive className="h-3.5 w-3.5" /> Arquivar
                  </button>
                </>
              )}
              {item.status === "sugerida" && (
                <>
                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => abrirEditor(item)}
                    className={botaoPrincipal}
                  >
                    <Pencil className="h-3.5 w-3.5" /> Escrever regra
                  </button>
                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => mudar(arquivarItem, item.id)}
                    className={botaoLinha}
                  >
                    <Archive className="h-3.5 w-3.5" /> Descartar
                  </button>
                </>
              )}
              {item.status === ("arquivada" satisfies StatusDaMemoria) && (
                <button
                  type="button"
                  disabled={pendente}
                  onClick={() => mudar(restaurarItem, item.id)}
                  className={botaoLinha}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Voltar para revisão
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
