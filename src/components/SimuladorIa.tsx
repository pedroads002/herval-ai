"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Bot,
  ChevronRight,
  Copy,
  FlaskConical,
  Info,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  User,
  UserRound,
  X,
} from "lucide-react";
import {
  AUTORES,
  MARCADORES,
  preencherMarcadores,
  type AutorMensagem,
  type Cenario,
  type DadosDoTesteIa,
  type MensagemSimulada,
} from "@/data/testeIa";
import {
  copiarCenario,
  excluirCenario,
  salvarCenario,
} from "@/lib/acoes/testeIa";
import {
  RESULTADO_INICIAL,
  type ResultadoDoCadastro,
} from "@/lib/acoes/resultadoDoCadastro";
import { Aviso, useQuandoDerCerto } from "@/components/cadastro/comuns";

const campoBase =
  "w-full rounded-controle border border-black/15 bg-herval-branco px-4 py-3 text-sm text-herval-preto outline-none transition-colors placeholder:text-black/35 focus:border-herval-verde focus:ring-4 focus:ring-herval-verde/20";

const botaoLinha =
  "inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3.5 py-2 text-xs font-bold text-black/70 transition-colors hover:border-black/35 disabled:opacity-50";

const botaoPrincipal =
  "inline-flex items-center gap-1.5 rounded-full bg-herval-verde px-4 py-2 text-xs font-bold text-herval-preto transition-colors hover:bg-herval-verdeEscuro disabled:opacity-50";

const rotulo = "text-[11px] font-bold uppercase tracking-wide text-black/45";

type Rascunho = {
  /** Nulo = cenário novo. */
  id: number | null;
  nome: string;
  descricao: string;
  mensagens: MensagemEmEdicao[];
};

type MensagemEmEdicao = {
  /** Só para a lista do React: a mensagem ainda nem tem id no banco. */
  chave: number;
  autor: AutorMensagem;
  texto: string;
  fonte: string;
};

export default function SimuladorIa({ dados }: { dados: DadosDoTesteIa }) {
  const router = useRouter();
  const [trocando, iniciarTroca] = useTransition();
  const [ocupado, iniciarAcao] = useTransition();

  const clinicaId = dados.clinicaEscolhida;
  const nosModelos = clinicaId === null;
  const lista = nosModelos ? dados.modelos : dados.cenarios;

  const [escolhidoId, setEscolhidoId] = useState<number | null>(null);
  /** Os ids de antes de criar/copiar: o que aparecer depois deles é o novo. */
  const [idsAntes, setIdsAntes] = useState<Set<number> | null>(null);
  const [visiveis, setVisiveis] = useState(1);
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [aviso, setAviso] = useState<ResultadoDoCadastro | null>(null);
  const [usarDados, setUsarDados] = useState(true);
  const [destino, setDestino] = useState("");
  const [modeloParaCopiar, setModeloParaCopiar] = useState("");

  const novo = idsAntes ? lista.find((c) => !idsAntes.has(c.id)) : undefined;
  const cenario =
    novo ?? lista.find((c) => c.id === escolhidoId) ?? lista[0] ?? null;

  const total = cenario?.mensagens.length ?? 0;
  const acabou = visiveis >= total;

  function trocarClinica(valor: string) {
    setEscolhidoId(null);
    setIdsAntes(null);
    setVisiveis(1);
    setRascunho(null);
    setAviso(null);
    iniciarTroca(() => router.push(`/teste-ia?clinica=${valor}`));
  }

  function escolher(id: number) {
    setEscolhidoId(id);
    setIdsAntes(null);
    setVisiveis(1);
    setRascunho(null);
    setAviso(null);
  }

  function criarNovo() {
    setAviso(null);
    setRascunho({
      id: null,
      nome: "",
      descricao: "",
      mensagens: [{ chave: 1, autor: "Lead", texto: "", fonte: "" }],
    });
  }

  function editar(atual: Cenario) {
    setAviso(null);
    setRascunho({
      id: atual.id,
      nome: atual.nome,
      descricao: atual.descricao,
      mensagens: atual.mensagens.map((m, i) => ({
        chave: i + 1,
        autor: m.autor,
        texto: m.texto,
        fonte: m.fonte ?? "",
      })),
    });
  }

  function aoSalvar(criou: boolean) {
    if (criou) setIdsAntes(new Set(lista.map((c) => c.id)));
    setRascunho(null);
    setVisiveis(1);
    router.refresh();
  }

  function apagar(atual: Cenario) {
    if (
      !window.confirm(
        `Apagar o cenário "${atual.nome}"? As mensagens dele também saem.`,
      )
    ) {
      return;
    }
    iniciarAcao(async () => {
      const resultado = await excluirCenario(atual.id);
      setAviso(resultado);
      if (resultado.ok) {
        setEscolhidoId(null);
        setIdsAntes(null);
        setVisiveis(1);
        router.refresh();
      }
    });
  }

  function copiar(origemId: number, para: number | null, rotuloDoDestino: string) {
    iniciarAcao(async () => {
      const resultado = await copiarCenario(origemId, para);
      setAviso(
        resultado.ok
          ? { ...resultado, mensagem: `Cenário copiado para ${rotuloDoDestino}.` }
          : resultado,
      );
      if (resultado.ok) {
        // Só aparece na tela se a cópia ficou na lista que está aberta.
        if (para === clinicaId) {
          setIdsAntes(new Set(lista.map((c) => c.id)));
          setVisiveis(1);
        }
        router.refresh();
      }
    });
  }

  const dadosParaMostrar = usarDados ? dados.dadosDaClinica : null;
  const modelosDisponiveis = dados.modelos;
  const outrasClinicas = dados.clinicas.filter((c) => c.id !== clinicaId);

  return (
    <div className="space-y-6">
      <p className="flex items-start gap-2.5 rounded-card border border-dashed border-black/25 bg-black/[0.03] px-5 py-4 text-sm font-medium text-black/70">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-herval-preto" />
        <span>
          <span className="font-extrabold text-herval-preto">
            Ambiente de teste: nada aqui é enviado a um lead real.
          </span>{" "}
          Os cenários são roteiros que você monta por clínica, com os dados
          cadastrados dela, para conferir o tom antes de qualquer coisa ir para
          o ar. Nenhuma IA é chamada.
        </span>
      </p>

      {dados.falha && (
        <p
          role="alert"
          className="rounded-controle border border-herval-vermelho/30 bg-herval-vermelho/5 px-4 py-3 text-xs font-bold text-herval-vermelho"
        >
          {dados.falha}
        </p>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <label className="block min-w-64">
          <span className={rotulo}>Clínica</span>
          <select
            value={clinicaId === null ? "modelos" : String(clinicaId)}
            onChange={(e) => trocarClinica(e.target.value)}
            disabled={trocando}
            className={`mt-1.5 ${campoBase}`}
          >
            {dados.clinicas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
            <option value="modelos">Modelos (ponto de partida)</option>
          </select>
        </label>
        {!nosModelos && dados.dadosDaClinica && (
          <label className="flex items-center gap-2 pb-3 text-xs font-bold text-black/70">
            <input
              type="checkbox"
              checked={usarDados}
              onChange={(e) => setUsarDados(e.target.checked)}
              className="h-4 w-4"
            />
            Mostrar com os dados cadastrados da clínica
          </label>
        )}
      </div>

      {nosModelos && (
        <p className="text-sm font-medium text-black/55">
          Os modelos são o ponto de partida: nada daqui é de uma clínica. Copie
          um para a clínica que você quer testar. Os marcadores entre chaves,
          como {"{endereco}"}, passam a mostrar os dados dela.
        </p>
      )}

      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-wide text-black/45">
          {nosModelos ? "Modelos" : "Cenários desta clínica"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {lista.map((opcao) => {
            const escolhido = cenario !== null && opcao.id === cenario.id;
            return (
              <button
                key={opcao.id}
                type="button"
                aria-pressed={escolhido}
                onClick={() => escolher(opcao.id)}
                className={[
                  "rounded-full px-4 py-2 text-sm font-bold transition-colors",
                  escolhido
                    ? "bg-herval-verde text-herval-preto"
                    : "border border-black/15 bg-herval-branco text-black/65 hover:border-black/30",
                ].join(" ")}
              >
                {opcao.nome}
              </button>
            );
          })}
          <button
            type="button"
            onClick={criarNovo}
            className={botaoLinha}
            disabled={ocupado}
          >
            <Plus className="h-3.5 w-3.5" />
            Novo cenário
          </button>
        </div>

        {!nosModelos && modelosDisponiveis.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select
              value={modeloParaCopiar}
              onChange={(e) => setModeloParaCopiar(e.target.value)}
              className={`${campoBase} max-w-xs py-2`}
              aria-label="Modelo para copiar para esta clínica"
            >
              <option value="">Copiar de um modelo…</option>
              {modelosDisponiveis.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={ocupado || modeloParaCopiar === ""}
              onClick={() => {
                copiar(
                  Number(modeloParaCopiar),
                  clinicaId,
                  "esta clínica",
                );
                setModeloParaCopiar("");
              }}
              className={botaoLinha}
            >
              <Copy className="h-3.5 w-3.5" />
              Trazer para esta clínica
            </button>
          </div>
        )}

        {aviso && <div className="mt-3"><Aviso estado={aviso} /></div>}
      </div>

      {rascunho ? (
        <EditorDeCenario
          // Recomeça do zero ao trocar de cenário: o formulário guarda estado.
          key={rascunho.id ?? "novo"}
          rascunho={rascunho}
          clinicaId={clinicaId}
          aoSalvar={aoSalvar}
          aoCancelar={() => setRascunho(null)}
        />
      ) : cenario === null ? (
        <div className="rounded-card border border-dashed border-black/20 px-6 py-10 text-center">
          <p className="text-sm font-bold text-herval-preto">
            {nosModelos
              ? "Ainda não há modelos."
              : "Esta clínica ainda não tem cenários."}
          </p>
          <p className="mt-1 text-sm font-medium text-black/55">
            {nosModelos
              ? "Crie um com “Novo cenário”."
              : "Crie um com “Novo cenário” ou traga um dos modelos acima."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <h3 className="text-base font-extrabold text-herval-preto">
              {cenario.nome}
            </h3>
            {cenario.descricao && (
              <p className="mt-1 text-sm font-medium text-black/55">
                {cenario.descricao}
              </p>
            )}
          </div>

          <div className="overflow-hidden rounded-card border border-black/10 bg-herval-branco shadow-card">
            <div className="space-y-4 bg-black/[0.02] px-5 py-6 md:px-8">
              {cenario.mensagens.slice(0, visiveis).map((mensagem, indice) => (
                <Balao
                  key={`${cenario.id}-${indice}`}
                  mensagem={{
                    ...mensagem,
                    texto: dadosParaMostrar
                      ? preencherMarcadores(mensagem.texto, dadosParaMostrar)
                      : mensagem.texto,
                  }}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-black/10 px-5 py-4 md:px-8">
              {acabou ? (
                <button
                  type="button"
                  onClick={() => setVisiveis(1)}
                  className="inline-flex items-center gap-2 rounded-controle border border-black/15 px-4 py-2.5 text-sm font-bold text-herval-preto transition-colors hover:border-black/35"
                >
                  <RotateCcw className="h-4 w-4" />
                  Recomeçar conversa
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setVisiveis((quantas) => quantas + 1)}
                  className="inline-flex items-center gap-2 rounded-controle bg-herval-verde px-4 py-2.5 text-sm font-bold text-herval-preto transition-colors hover:bg-herval-verdeEscuro"
                >
                  Avançar conversa
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}

              <span role="status" className="text-sm font-medium text-black/55">
                Mensagem{" "}
                <span className="font-extrabold text-herval-preto">
                  {Math.min(visiveis, total)}
                </span>{" "}
                de{" "}
                <span className="font-extrabold text-herval-preto">{total}</span>
                {acabou && " · fim do roteiro"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => editar(cenario)}
              disabled={ocupado}
              className={botaoLinha}
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar cenário
            </button>

            <select
              value={destino}
              onChange={(e) => setDestino(e.target.value)}
              className={`${campoBase} max-w-xs py-2`}
              aria-label="Copiar este cenário para"
            >
              <option value="">Copiar este cenário para…</option>
              {!nosModelos && <option value={String(clinicaId)}>Esta clínica (duplicar)</option>}
              {outrasClinicas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
              {!nosModelos && <option value="modelos">Modelos</option>}
              {nosModelos && <option value="modelos">Modelos (duplicar)</option>}
            </select>
            <button
              type="button"
              disabled={ocupado || destino === ""}
              onClick={() => {
                const para = destino === "modelos" ? null : Number(destino);
                const nome =
                  para === null
                    ? "os modelos"
                    : (dados.clinicas.find((c) => c.id === para)?.nome ??
                      "a clínica");
                copiar(cenario.id, para, nome);
                setDestino("");
              }}
              className={botaoLinha}
            >
              <Copy className="h-3.5 w-3.5" />
              Copiar
            </button>

            <button
              type="button"
              onClick={() => apagar(cenario)}
              disabled={ocupado}
              className={`${botaoLinha} text-herval-vermelho`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Apagar
            </button>
          </div>

          {!nosModelos && clinicaId !== null ? (
            <RodarComAHelo
              // Recomeça ao trocar de cenário ou de clínica.
              key={`${clinicaId}-${cenario.id}`}
              clinicaId={clinicaId}
              falas={cenario.mensagens
                .filter((m) => m.autor === "Lead")
                .map((m) =>
                  dadosParaMostrar
                    ? preencherMarcadores(m.texto, dadosParaMostrar)
                    : m.texto,
                )}
            />
          ) : (
            <p className="rounded-controle border border-dashed border-black/20 bg-black/[0.03] px-4 py-3 text-xs font-medium text-black/55">
              Para rodar com a Helô de verdade, escolha uma clínica e traga um
              cenário dela: o teste usa o cadastro da clínica.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function EditorDeCenario({
  rascunho,
  clinicaId,
  aoSalvar,
  aoCancelar,
}: {
  rascunho: Rascunho;
  clinicaId: number | null;
  aoSalvar: (criou: boolean) => void;
  aoCancelar: () => void;
}) {
  const [estado, executar, enviando] = useActionState(
    salvarCenario,
    RESULTADO_INICIAL,
  );
  useQuandoDerCerto(estado, () => aoSalvar(rascunho.id === null));

  const [nome, setNome] = useState(rascunho.nome);
  const [descricao, setDescricao] = useState(rascunho.descricao);
  const [mensagens, setMensagens] = useState(rascunho.mensagens);
  const proximaChave = useRef(
    Math.max(0, ...rascunho.mensagens.map((m) => m.chave)) + 1,
  );
  const areas = useRef<Record<number, HTMLTextAreaElement | null>>({});
  const [focoChave, setFocoChave] = useState<number | null>(null);

  function mudar(chave: number, campos: Partial<MensagemEmEdicao>) {
    setMensagens((atuais) =>
      atuais.map((m) => (m.chave === chave ? { ...m, ...campos } : m)),
    );
  }

  function acrescentar(autor: AutorMensagem) {
    const chave = proximaChave.current++;
    setMensagens((atuais) => [...atuais, { chave, autor, texto: "", fonte: "" }]);
  }

  function mover(indice: number, passo: -1 | 1) {
    setMensagens((atuais) => {
      const alvo = indice + passo;
      if (alvo < 0 || alvo >= atuais.length) return atuais;
      const copia = [...atuais];
      [copia[indice], copia[alvo]] = [copia[alvo], copia[indice]];
      return copia;
    });
  }

  function tirar(chave: number) {
    setMensagens((atuais) => atuais.filter((m) => m.chave !== chave));
  }

  function inserirMarcador(marcador: string) {
    const chave = focoChave ?? mensagens[mensagens.length - 1]?.chave;
    if (chave === undefined) return;
    const area = areas.current[chave];
    const atual = mensagens.find((m) => m.chave === chave);
    if (!atual) return;
    const inicio = area?.selectionStart ?? atual.texto.length;
    const fim = area?.selectionEnd ?? atual.texto.length;
    const texto = `${atual.texto.slice(0, inicio)}{${marcador}}${atual.texto.slice(fim)}`;
    mudar(chave, { texto });
  }

  const paraEnvio = JSON.stringify(
    mensagens.map((m) => ({ autor: m.autor, texto: m.texto, fonte: m.fonte })),
  );

  return (
    <form
      action={executar}
      className="space-y-5 rounded-card border border-black/10 bg-herval-branco p-6 shadow-card"
    >
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-sm font-extrabold tracking-tight text-herval-preto">
          {rascunho.id === null ? "Novo cenário" : "Editar cenário"}
        </h3>
        <button
          type="button"
          onClick={aoCancelar}
          aria-label="Fechar sem salvar"
          className="rounded-full p-1.5 text-black/45 hover:bg-black/5"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {rascunho.id !== null && (
        <input type="hidden" name="id" value={rascunho.id} />
      )}
      {clinicaId !== null && (
        <input type="hidden" name="clinica" value={clinicaId} />
      )}
      <input type="hidden" name="ativo" value="1" />
      <input type="hidden" name="mensagens" value={paraEnvio} />

      <label className="block">
        <span className={rotulo}>Nome do cenário</span>
        <input
          name="nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          maxLength={80}
          placeholder="Ex.: Lead pergunta se pode parcelar"
          className={`mt-1.5 ${campoBase}`}
        />
      </label>

      <label className="block">
        <span className={rotulo}>Descrição (opcional)</span>
        <input
          name="descricao"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          maxLength={300}
          placeholder="Em que situação esta conversa acontece"
          className={`mt-1.5 ${campoBase}`}
        />
      </label>

      <div>
        <p className={rotulo}>Dados da clínica (clique para inserir no texto)</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {MARCADORES.map((m) => (
            <button
              key={m.chave}
              type="button"
              onClick={() => inserirMarcador(m.chave)}
              className="rounded-full border border-black/15 px-3 py-1 text-[11px] font-bold text-black/65 transition-colors hover:border-black/35"
            >
              {m.rotulo}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] font-medium text-black/45">
          Na conversa, cada marcador vira o dado cadastrado da clínica. Quem
          falta no cadastro aparece avisado, nunca inventado.
        </p>
      </div>

      <div className="space-y-3">
        <p className={rotulo}>Conversa</p>
        {mensagens.map((m, indice) => (
          <div
            key={m.chave}
            className="space-y-2 rounded-controle border border-black/10 bg-black/[0.02] p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-black/40">
                {indice + 1}
              </span>
              <select
                value={m.autor}
                onChange={(e) =>
                  mudar(m.chave, { autor: e.target.value as AutorMensagem })
                }
                className={`${campoBase} w-auto py-2`}
                aria-label={`Quem fala na mensagem ${indice + 1}`}
              >
                {AUTORES.map((a) => (
                  <option key={a} value={a}>
                    {a === "Sistema" ? "Aviso do sistema" : a}
                  </option>
                ))}
              </select>
              <span className="ml-auto flex gap-1">
                <button
                  type="button"
                  onClick={() => mover(indice, -1)}
                  disabled={indice === 0}
                  aria-label="Subir"
                  className="rounded-full p-1.5 text-black/50 hover:bg-black/5 disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => mover(indice, 1)}
                  disabled={indice === mensagens.length - 1}
                  aria-label="Descer"
                  className="rounded-full p-1.5 text-black/50 hover:bg-black/5 disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => tirar(m.chave)}
                  disabled={mensagens.length === 1}
                  aria-label="Tirar esta mensagem"
                  className="rounded-full p-1.5 text-herval-vermelho hover:bg-herval-vermelho/5 disabled:opacity-30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>
            <textarea
              ref={(el) => {
                areas.current[m.chave] = el;
              }}
              value={m.texto}
              onChange={(e) => mudar(m.chave, { texto: e.target.value })}
              onFocus={() => setFocoChave(m.chave)}
              rows={2}
              maxLength={1000}
              placeholder="O que é dito"
              className={campoBase}
            />
            <input
              value={m.fonte}
              onChange={(e) => mudar(m.chave, { fonte: e.target.value })}
              maxLength={200}
              placeholder="Origem (opcional): de qual tela do sistema vem este conteúdo"
              className={`${campoBase} py-2 text-xs`}
            />
          </div>
        ))}

        <div className="flex flex-wrap gap-2">
          {(["Lead", "IA", "Humano", "Sistema"] as AutorMensagem[]).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => acrescentar(a)}
              disabled={mensagens.length >= 60}
              className={botaoLinha}
            >
              <Plus className="h-3.5 w-3.5" />
              {a === "Sistema" ? "Aviso do sistema" : `Fala de ${a}`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={enviando} className={botaoPrincipal}>
          <Save className="h-3.5 w-3.5" />
          {enviando ? "Salvando…" : "Salvar cenário"}
        </button>
        <button type="button" onClick={aoCancelar} className={botaoLinha}>
          Cancelar
        </button>
        <Aviso estado={estado} />
      </div>
    </form>
  );
}

function Balao({ mensagem }: { mensagem: MensagemSimulada }) {
  // Aviso do sistema: não é fala de ninguém, então fica centralizado.
  if (mensagem.autor === "Sistema") {
    return (
      <div className="flex justify-center">
        <div className="max-w-xl rounded-controle border border-dashed border-black/20 bg-herval-branco px-4 py-3 text-center">
          <p className="flex items-start gap-2 text-xs font-medium text-black/60">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {mensagem.texto}
          </p>
          {mensagem.fonte && <Fonte texto={mensagem.fonte} centralizado />}
        </div>
      </div>
    );
  }

  const doLead = mensagem.autor === "Lead";
  const Icone = doLead ? UserRound : mensagem.autor === "IA" ? Bot : User;

  const estilo = doLead
    ? "border border-black/10 bg-herval-branco text-herval-preto"
    : mensagem.autor === "IA"
      ? "bg-herval-verde text-herval-preto"
      : "bg-herval-preto text-herval-branco";

  return (
    <div className={`flex ${doLead ? "justify-start" : "justify-end"}`}>
      <div className="max-w-lg">
        <p
          className={[
            "mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-black/45",
            doLead ? "" : "justify-end",
          ].join(" ")}
        >
          <Icone className="h-3 w-3" />
          {mensagem.autor}
        </p>
        <div
          className={`whitespace-pre-line rounded-card px-4 py-3 text-sm leading-relaxed ${estilo}`}
        >
          {mensagem.texto}
        </div>
        {mensagem.fonte && <Fonte texto={mensagem.fonte} />}
      </div>
    </div>
  );
}

/** Mostra de qual tela do sistema saiu aquele conteúdo. */
function Fonte({
  texto,
  centralizado = false,
}: {
  texto: string;
  centralizado?: boolean;
}) {
  return (
    <p
      className={`mt-1.5 text-[11px] font-medium text-black/40 ${
        centralizado ? "" : "text-right"
      }`}
    >
      Origem: {texto}
    </p>
  );
}


type RodadaReal = {
  indice: number;
  fala_do_lead: string;
  resposta_da_helo: string;
  ferramentas: string[];
};

const NOME_DAS_FERRAMENTAS: Record<string, string> = {
  calendar_agent2: "agenda",
  fotos_agent: "fotos",
  nome_agent: "salvar o nome",
  especialista_agent: "transferir para a especialista",
  thinking1: "pensar",
};

const MAXIMO_DE_FALAS = 8;

/**
 * Roda as falas do lead deste cenário com a Helô de verdade (o cérebro com o
 * cadastro da clínica), pelo workflow isolado do n8n. Nada é enviado a lead e
 * nada é gravado: agenda, fotos, nome e especialista são simulados. Cada fala
 * custa uma chamada à OpenAI, por isso a confirmação antes. Ver
 * `api/admin/teste-ia/rodar`.
 */
function RodarComAHelo({
  clinicaId,
  falas,
}: {
  clinicaId: number;
  falas: string[];
}) {
  const [rodando, setRodando] = useState(false);
  const [erro, setErro] = useState("");
  const [rodadas, setRodadas] = useState<RodadaReal[] | null>(null);

  const usadas = falas.slice(0, MAXIMO_DE_FALAS);
  const cortadas = falas.length > MAXIMO_DE_FALAS;

  async function rodar() {
    if (usadas.length === 0) return;
    const ok = window.confirm(
      `Rodar ${usadas.length} ${usadas.length === 1 ? "fala" : "falas"} com a Helô de verdade?\n\nCada fala usa cerca de 13 mil tokens da OpenAI (custo real). Nada é enviado a ninguém e nada é gravado.`,
    );
    if (!ok) return;

    setRodando(true);
    setErro("");
    setRodadas(null);
    try {
      const resposta = await fetch("/api/admin/teste-ia/rodar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ clinica_id: clinicaId, falas: usadas }),
      });
      const dados = (await resposta.json().catch(() => null)) as {
        ok: boolean;
        motivo?: string;
        rodadas?: RodadaReal[];
      } | null;
      if (!resposta.ok || !dados?.ok || !dados.rodadas) {
        setErro(dados?.motivo ?? "Não deu para rodar o teste.");
        return;
      }
      setRodadas(dados.rodadas);
    } catch {
      setErro("Não deu para rodar o teste. Confira a conexão.");
    } finally {
      setRodando(false);
    }
  }

  return (
    <section className="space-y-4 rounded-card border border-black/10 bg-herval-branco p-5 shadow-card md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h4 className="flex items-center gap-2 text-sm font-extrabold text-herval-preto">
            <FlaskConical className="h-4 w-4" />
            Rodar com a Helô de verdade
          </h4>
          <p className="mt-1 text-xs font-medium text-black/55">
            Manda as {usadas.length}{" "}
            {usadas.length === 1 ? "fala do lead" : "falas do lead"} deste
            cenário para a Helô, com o cadastro desta clínica, e mostra o que
            ela responderia. Nada é enviado a lead e nada é gravado: agenda,
            fotos, nome e especialista são simulados, e os horários livres são
            fictícios.
          </p>
          {cortadas && (
            <p className="mt-1 text-xs font-bold text-black/60">
              O cenário tem {falas.length} falas do lead; só as primeiras{" "}
              {MAXIMO_DE_FALAS} vão.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void rodar()}
          disabled={rodando || usadas.length === 0}
          className={botaoPrincipal}
        >
          {rodando ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              A Helô está respondendo…
            </>
          ) : (
            "Rodar com a Helô de verdade"
          )}
        </button>
      </div>

      {usadas.length === 0 && (
        <p className="text-xs font-medium text-black/55">
          Este cenário não tem nenhuma fala do lead para mandar.
        </p>
      )}

      {erro && (
        <p
          role="alert"
          className="rounded-controle border border-herval-vermelho/30 bg-herval-vermelho/5 px-4 py-3 text-xs font-bold text-herval-vermelho"
        >
          {erro}
        </p>
      )}

      {rodadas && (
        <div className="space-y-4 rounded-card bg-black/[0.02] px-4 py-5 md:px-6">
          {rodadas.map((r) => (
            <div key={r.indice} className="space-y-2">
              <Balao
                mensagem={{ autor: "Lead", texto: r.fala_do_lead }}
              />
              <Balao
                mensagem={{
                  autor: "IA",
                  texto: r.resposta_da_helo || "(a Helô não respondeu)",
                  fonte: "Helô de verdade (teste, nada foi enviado)",
                }}
              />
              {r.ferramentas.length > 0 && (
                <p className="text-right text-[11px] font-bold text-black/50">
                  Tentou usar (simulado):{" "}
                  {r.ferramentas
                    .map((f) => NOME_DAS_FERRAMENTAS[f] ?? f)
                    .join(", ")}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
