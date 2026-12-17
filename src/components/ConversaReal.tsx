"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ModelosDoChat from "@/components/ModelosDoChat";
import NomeDoLeadEditavel from "@/components/NomeDoLeadEditavel";
import {
  ArrowLeft,
  Bot,
  BotOff,
  Building2,
  ExternalLink,
  Image as ImagemIcone,
  Info,
  ListPlus,
  Mic,
  MicOff,
  Paperclip,
  Phone,
  Send,
  StickyNote,
  Stethoscope,
  Trophy,
  UserRound,
  Users,
  Video,
  Wallet,
  X,
} from "lucide-react";
import {
  ehDoLead,
  ehMidia,
  formatosDeMidia,
  textoVisivel,
  type FormatoDeMidia,
} from "@/data/mensagens";
import FormularioDeTarefa from "@/components/FormularioDeTarefa";
import MarcarComoPerdido from "@/components/MarcarComoPerdido";
import VendasDoLead from "@/components/VendasDoLead";
import TrocarEtapa from "@/components/TrocarEtapa";
import {
  duracaoEmMinutos,
  useGravadorDeAudio,
} from "@/components/useGravadorDeAudio";
import {
  abasDoAtendimento,
  AbaAgenda,
  AbaLigacoes,
  type AbaDoAtendimento,
} from "@/components/AbasDoAtendimento";
import { ligacoesDoLead, type Ligacao } from "@/data/ligacoes";
import { ETAPA_GANHA, ETAPA_PERDIDA } from "@/data/leads";
import { tempoRelativo, tempoRelativoPorExtenso } from "@/lib/tempo";
import type {
  EspecialidadeDaClinica,
  LeadEmAtendimento,
  MensagemEmAtendimento,
  NotaEmAtendimento,
} from "@/lib/dados/atendimento";
import type {
  ProfissionalCadastrado,
  UnidadeDoCadastro,
} from "@/lib/dados/profissionais";
import type { Consulta, Remarcacao } from "@/lib/dados/agenda";
import type {
  FichaDaEstrategia,
  TipoDeAvaliacao,
} from "@/lib/dados/fichaDaEstrategia";
import {
  formatarFaixaDeValorMedio,
  formatarValorDaAvaliacao,
} from "@/lib/formato";

/** O ícone que acompanha a bolha quando a mensagem chegou sem texto. */
const iconeDoFormato: Record<FormatoDeMidia, typeof Mic> = {
  audio: Mic,
  imagem: ImagemIcone,
  video: Video,
};

/**
 * O mesmo limite que a rota aplica no servidor.
 *
 * Aqui ele evita a viagem: subir 4 MB para receber "grande demais" gasta o
 * tempo do CRC e a internet da clínica. Lá ele impede que alguém contorne
 * esta checagem. As duas existem por motivos diferentes.
 */
const LIMITE_DO_ARQUIVO = 3 * 1024 * 1024;

/** Só o que a Evolution sabe mandar e a conversa sabe mostrar. */
const ACEITOS = "image/*,audio/*,video/*";

/**
 * De que formato é este arquivo, pelo tipo que o navegador informou.
 *
 * Nulo quando não é nenhum dos três — documento, planilha, o que for. O
 * `accept` do seletor já filtra, mas ele é só uma sugestão: dá para arrastar
 * qualquer coisa para dentro, e o navegador aceita.
 */
function formatoDoArquivo(arquivo: File): FormatoDeMidia | null {
  if (arquivo.type.startsWith("image/")) return "imagem";
  if (arquivo.type.startsWith("audio/")) return "audio";
  if (arquivo.type.startsWith("video/")) return "video";
  return null;
}

/** O arquivo como base64 puro, sem o prefixo `data:` que o leitor acrescenta. */
function lerComoBase64(arquivo: File) {
  return new Promise<string>((resolver, recusar) => {
    const leitor = new FileReader();
    leitor.onload = () => {
      const texto = String(leitor.result ?? "");
      const virgula = texto.indexOf(",");
      resolver(virgula >= 0 ? texto.slice(virgula + 1) : texto);
    };
    leitor.onerror = () => recusar(new Error("Não deu para ler o arquivo."));
    leitor.readAsDataURL(arquivo);
  });
}

/**
 * O glifo do WhatsApp, embutido como SVG — o lucide-react não traz ícones de
 * marca, e é esse reconhecimento visual que diferencia o botão de "Ligar" do
 * de "Ligar pelo WhatsApp" antes mesmo de ler o texto.
 */
function IconeWhatsApp({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.87 9.87 0 0 0 4.79 1.22h.004c5.46 0 9.9-4.44 9.9-9.9 0-2.64-1.03-5.12-2.9-6.99A9.82 9.82 0 0 0 12.04 2Zm0 1.67c2.21 0 4.29.86 5.86 2.43a8.23 8.23 0 0 1 2.42 5.86c0 4.56-3.72 8.28-8.29 8.28a8.3 8.3 0 0 1-4.22-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.22 8.22 0 0 1-1.26-4.4c0-4.57 3.72-8.31 8.28-8.31Zm-4.5 4.37c-.17 0-.44.06-.67.32-.23.26-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.6.13.17 1.76 2.8 4.37 3.82 2.17.86 2.61.69 3.08.65.47-.04 1.52-.62 1.73-1.22.22-.6.22-1.11.15-1.22-.07-.1-.24-.17-.5-.3-.27-.13-1.53-.76-1.77-.84-.24-.1-.41-.13-.59.13-.17.27-.67.84-.82 1.01-.15.17-.3.19-.57.07-.27-.13-1.13-.42-2.15-1.33-.8-.72-1.33-1.6-1.49-1.87-.15-.27-.02-.42.12-.55.12-.12.27-.3.4-.46.13-.15.17-.26.26-.43.09-.17.04-.33-.02-.46-.07-.13-.59-1.46-.82-2-.22-.52-.44-.45-.6-.46-.15 0-.33 0-.5 0Z" />
    </svg>
  );
}

/**
 * A conversa de um lead, lida do banco.
 *
 * Substituiu a tela antiga de atendimento, que dependia de ligação,
 * agendamento, régua e score — nenhum deles existia no banco. Aproveitá-la
 * obrigaria a inventar esses campos, e um score plausível ao lado de uma
 * conversa real é pior que nenhum score: o CRC não teria como saber qual
 * metade acreditar. Ela foi removida junto com esta mudança.
 *
 * A coluna da conversa, as notas, o histórico, a Agenda (pelo prop
 * `consultas`) e agora a aba Ligações (pelo prop `ligacoes`) leem o banco.
 * Ligações vem vazia de verdade, e não de propósito cosmético: a tabela
 * existe e está protegida por RLS, mas quem grava uma tentativa ainda não
 * existe — isso depende da integração com a API de telefonia/WhatsApp.
 * Marcar uma consulta ainda não sai do navegador; registrar ligação também
 * não, pelo mesmo motivo.
 */
export default function ConversaReal({
  lead,
  mensagens,
  notas: notasIniciais,
  clinica,
  especialidades,
  falha,
  envioConfigurado,
  unidades,
  equipe,
  consultas,
  remarcacoes,
  ehAdmin,
  ligacoes,
}: {
  lead: LeadEmAtendimento | null;
  mensagens: MensagemEmAtendimento[];
  notas: NotaEmAtendimento[];
  clinica: FichaDaEstrategia | null;
  especialidades: EspecialidadeDaClinica[];
  falha: string | null;
  /**
   * Se este ambiente sabe enviar. Vem do servidor porque depende de variáveis
   * que o navegador não pode ler — e sem isso o botão prometeria um envio que
   * falharia só depois do clique.
   */
  envioConfigurado: boolean;
  /** As unidades do cliente deste lead — onde a consulta pode acontecer. */
  unidades: UnidadeDoCadastro[];
  /** Quem atende nessas unidades, com o que cada um realiza. */
  equipe: ProfissionalCadastrado[];
  /** As consultas já marcadas para este lead, lidas do banco. */
  consultas: Consulta[];
  /** O histórico de remarcação dessas consultas. */
  remarcacoes: Remarcacao[];
  /** Acesso ADM (equipe Herval): escolhe IA ou CRC ao agendar. */
  ehAdmin: boolean;
  /**
   * As tentativas de ligação já registradas para este lead, lidas do banco.
   * Hoje sempre vazia: ver o comentário no topo do arquivo.
   */
  ligacoes: Ligacao[];
}) {
  const [conversa, setConversa] = useState(mensagens);
  const [notas, setNotas] = useState(notasIniciais);

  /**
   * A tela se recarrega sozinha a cada poucos segundos, e o que vem do servidor
   * manda. Sem isto, a atualização automática traria dado novo e a conversa
   * continuaria mostrando o estado do primeiro carregamento — o defeito exato
   * que a atualização veio resolver.
   *
   * É o ajuste de estado durante a renderização, e não um efeito: assim a tela
   * nunca chega a desenhar uma vez com o dado velho.
   *
   * A mensagem que acabou de ser enviada não pisca: ela só entra na lista
   * depois que o n8n confirma que gravou, então já está no banco quando a
   * próxima leitura acontece.
   *
   * A pausa da Helô entra no mesmo espelho, e pelo mesmo motivo: quem pausa num
   * computador precisa ver a pausa aparecer no outro. O clique também só troca
   * este estado depois de a rota confirmar que gravou.
   *
   * A etapa segue o mesmo caminho, pelo mesmo motivo de `iaPausada`: é o que
   * permite ao botão "Marcar como perdido" atualizar o selo do cabeçalho assim
   * que o servidor confirma, sem esperar a próxima leitura automática — e sem
   * nunca mostrar "Venda Perdida" antes de o banco dizer isso de verdade.
   */
  const [iaPausada, setIaPausada] = useState(lead?.iaPausada ?? false);
  const [pausa, setPausa] = useState(lead?.pausa ?? null);
  const [etapa, setEtapa] = useState(lead?.etapa ?? null);
  const [mudandoIa, setMudandoIa] = useState(false);
  const [avisoDaIa, setAvisoDaIa] = useState<string | null>(null);

  const [ultimaLeitura, setUltimaLeitura] = useState(mensagens);
  if (mensagens !== ultimaLeitura) {
    setUltimaLeitura(mensagens);
    setConversa(mensagens);
    setNotas(notasIniciais);
    setIaPausada(lead?.iaPausada ?? false);
    setPausa(lead?.pausa ?? null);
    setEtapa(lead?.etapa ?? null);
  }
  const [aba, setAba] = useState<AbaDoAtendimento>("Agenda");
  const [agendamentoAberto, setAgendamentoAberto] = useState(false);
  const [criandoTarefa, setCriandoTarefa] = useState(false);
  const [marcandoPerdido, setMarcandoPerdido] = useState(false);
  const [vendasAbertas, setVendasAbertas] = useState(false);
  // Vindo do selo de etapa ("Venda Ganha"), o modal já abre no formulário.
  const [vendasRegistrando, setVendasRegistrando] = useState(false);
  const [texto, setTexto] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [salvandoNota, setSalvandoNota] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [avisoDeEnvio, setAvisoDeEnvio] = useState<string | null>(null);
  const [avisoDaNota, setAvisoDaNota] = useState<string | null>(null);

  const botaoTarefaRef = useRef<HTMLButtonElement>(null);

  // Esc fecha o painel de tarefa, e o foco volta pro botão que abriu —
  // mesma garantia que o modal de perda já tem por conta própria.
  useEffect(() => {
    if (!criandoTarefa) return;

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setCriandoTarefa(false);
    }

    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      botaoTarefaRef.current?.focus();
    };
  }, [criandoTarefa]);

  /**
   * A linha do tempo não tem tabela própria, de propósito: ela é derivada do
   * que já está gravado — a chegada do lead, cada fala e cada nota. Copiar
   * isso para um registro separado criaria duas versões do mesmo fato, livres
   * para discordarem.
   *
   * Mudança de etapa ainda não entra aqui porque nada no painel muda etapa de
   * verdade. A tabela já existe e passa a alimentar esta lista sozinha no dia
   * em que isso mudar.
   */
  const linhaDoTempo = useMemo(() => {
    if (!lead) return [];

    const eventos = [
      {
        chave: "chegada",
        minutosAtras: lead.minutosAtras,
        titulo: "Lead chegou",
        detalhe: lead.origem,
      },
      ...conversa.map((m) => ({
        chave: `m${m.id}`,
        minutosAtras: m.minutosAtras,
        titulo: ehDoLead(m)
          ? "Mensagem do lead"
          : `Resposta · ${m.remetente.nome ?? m.remetente.tipo}`,
        detalhe: textoVisivel(m),
      })),
      ...notas.map((n) => ({
        chave: `n${n.id}`,
        minutosAtras: n.minutosAtras,
        titulo: `Nota · ${n.autor}`,
        detalhe: n.texto,
      })),
      /**
       * A pausa da Helô, quando há uma valendo.
       *
       * Entra como um evento só, e não como um par pausou/reativou: o banco
       * guarda a pausa que está valendo agora, não a série de todas elas.
       * Reativar limpa o registro, e o evento sai da lista junto — o Log
       * mostra "a Helô está pausada desde", que é o que o CRC precisa saber
       * antes de responder. Histórico de todas as pausas é outra decisão.
       */
      ...(pausa
        ? [
            {
              chave: "pausa",
              minutosAtras: pausa.minutosAtras,
              titulo: "Helô pausada",
              detalhe: pausa.horas
                ? `por ${pausa.por} às ${pausa.horas}`
                : `por ${pausa.por}`,
            },
          ]
        : []),
    ];

    // Do mais recente para o mais antigo: quem abre a tela quer saber o que
    // acabou de acontecer, não como começou.
    return eventos.sort((a, b) => a.minutosAtras - b.minutosAtras);
  }, [lead, conversa, notas, pausa]);

  /** As ligações deste lead, do prop `ligacoes` — já vêm do banco. */
  const chamadas = useMemo(
    () => (lead ? ligacoesDoLead(ligacoes, lead.id) : []),
    [ligacoes, lead],
  );

  /**
   * Abrir a conversa no fim, e não no começo.
   *
   * A mensagem que importa é a última, e a lista cresce para baixo. Sem isto,
   * um lead com vinte e três mensagens abriria no "Oi" de dois dias atrás e o
   * CRC teria que rolar até embaixo toda vez — inclusive a cada atualização
   * automática, de dez em dez segundos.
   */
  /**
   * O gravador entrega um `File` igual ao do clipe, e por isso cai no mesmo
   * `arquivo`: daqui para frente nada distingue nota de voz de anexo. Um
   * segundo caminho de envio seria outra chance de os dois divergirem.
   */
  const gravador = useGravadorDeAudio({
    aoTerminar: (audio) => {
      setArquivo(audio);
      setAviso(null);
    },
    aoFalhar: setAviso,
  });

  const gravando = gravador.estado === "gravando";

  const areaDaConversa = useRef<HTMLDivElement>(null);
  // A atualização automática recria a lista a cada 10 s; rolar ao fim a cada
  // vez puxava para baixo quem estava lendo mensagens antigas. Só rola na
  // abertura e quando chega mensagem nova — e, nesse caso, só se a pessoa já
  // estava perto do fim (ou se a mensagem nova é dela).
  const ultimaMensagemVista = useRef<number | null>(null);
  const abriu = useRef(false);
  useEffect(() => {
    const area = areaDaConversa.current;
    if (!area) return;
    const ultima = conversa.length ? conversa[conversa.length - 1] : null;
    const idUltima = ultima ? ultima.id : null;
    if (!abriu.current) {
      abriu.current = true;
      ultimaMensagemVista.current = idUltima;
      area.scrollTop = area.scrollHeight;
      return;
    }
    if (idUltima === ultimaMensagemVista.current) return;
    ultimaMensagemVista.current = idUltima;
    const pertoDoFim =
      area.scrollHeight - area.scrollTop - area.clientHeight < 160;
    if (pertoDoFim || (ultima && !ehDoLead(ultima))) {
      area.scrollTop = area.scrollHeight;
    }
  }, [conversa]);

  if (falha) {
    return (
      <Recado
        titulo="Não deu para carregar esta conversa."
        texto={falha}
        tom="erro"
      />
    );
  }

  /**
   * Id que não existe no banco. O caso mais provável é ter chegado por um card
   * do Funil, que ainda usa dado de exemplo — por isso o texto explica a
   * situação em vez de dizer que o lead não existe, o que soaria como defeito.
   */
  if (!lead) {
    return (
      <Recado
        titulo="Este lead não está no banco de dados."
        texto="A tela de Atendimento mostra as conversas reais. Os cards do Funil ainda vêm de dados de exemplo, e não têm conversa para abrir."
        tom="neutro"
      />
    );
  }

  async function enviar() {
    if (!lead) return;
    const conteudo = texto.trim();
    // Com arquivo, o texto é legenda e pode ser vazio: mandar uma foto sem
    // dizer nada é normal numa conversa.
    if (conteudo === "" && !arquivo) return;

    setEnviando(true);
    setAviso(null);
    setAvisoDeEnvio(null);

    try {
      let midia: { tipo: FormatoDeMidia; base64: string } | null = null;
      if (arquivo) {
        const tipo = formatoDoArquivo(arquivo);
        if (!tipo) {
          setAviso("Só dá para enviar imagem, áudio ou vídeo por aqui.");
          return;
        }
        if (arquivo.size > LIMITE_DO_ARQUIVO) {
          setAviso(
            `O arquivo tem ${(arquivo.size / 1024 / 1024).toFixed(1)} MB e o limite é ${LIMITE_DO_ARQUIVO / 1024 / 1024} MB.`,
          );
          return;
        }
        midia = { tipo, base64: await lerComoBase64(arquivo) };
      }

      const resposta = await fetch("/api/crc/enviar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          leadId: lead.id,
          // O telefone cru, como está gravado: a conferência do lado do n8n
          // compara só dígitos, e o formatado perde o código do país.
          telefone: lead.telefoneBruto,
          texto: conteudo,
          ...(midia ? { midia } : {}),
        }),
      });
      const resultado = (await resposta.json().catch(() => null)) as {
        enviada?: boolean;
        motivo?: string;
        autor?: string;
      } | null;

      if (!resultado?.enviada) {
        setAviso(resultado?.motivo ?? "A mensagem não foi enviada.");
        return;
      }

      // Só entra na conversa depois de confirmado. Mostrar antes faria a tela
      // afirmar que o lead recebeu algo que talvez não tenha saído.
      setConversa((atuais) => [
        ...atuais,
        {
          id: Date.now(),
          leadId: lead.id,
          remetente: { tipo: "Humano", nome: resultado.autor },
          formato: midia ? midia.tipo : "texto",
          minutosAtras: 0,
          texto: conteudo,
          status: "enviada",
        },
      ]);
      setTexto("");
      setArquivo(null);
    } catch {
      setAviso(
        "Não deu para falar com o servidor. Confira no WhatsApp antes de reenviar.",
      );
    } finally {
      setEnviando(false);
    }
  }

  async function salvarNota() {
    if (!lead) return;
    const conteudo = nota.trim();
    if (conteudo === "") return;

    setSalvandoNota(true);
    setAvisoDaNota(null);

    try {
      const resposta = await fetch("/api/crc/nota", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // O autor não vai daqui: quem assina é o servidor, pela sessão.
        body: JSON.stringify({ leadId: lead.id, texto: conteudo }),
      });
      const resultado = (await resposta.json().catch(() => null)) as {
        salva?: boolean;
        motivo?: string;
        nota?: NotaEmAtendimento;
      } | null;

      if (!resultado?.salva || !resultado.nota) {
        setAvisoDaNota(resultado?.motivo ?? "A nota não foi salva.");
        return;
      }

      setNotas((atuais) => [resultado.nota as NotaEmAtendimento, ...atuais]);
      setNota("");
    } catch {
      setAvisoDaNota("Não deu para falar com o servidor. Tente de novo.");
    } finally {
      setSalvandoNota(false);
    }
  }

  /**
   * Liga e desliga a Helô neste lead.
   *
   * Só troca o botão depois de a rota confirmar a gravação. Trocar antes — o
   * chamado estado otimista — deixaria o CRC lendo "Helô pausada" com a Helô
   * ativa no banco, e é justo nesse botão que a tela não pode estar mentindo.
   */
  async function alternarIa() {
    if (!lead || mudandoIa) return;

    const pausar = !iaPausada;
    setMudandoIa(true);
    setAvisoDaIa(null);

    try {
      const resposta = await fetch("/api/crc/ia", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // Quem pausou não vai daqui: quem assina é o servidor, pela sessão.
        body: JSON.stringify({ leadId: lead.id, pausar }),
      });
      const resultado = (await resposta.json().catch(() => null)) as {
        gravado?: boolean;
        motivo?: string;
        iaPausada?: boolean;
        pausa?: LeadEmAtendimento["pausa"];
      } | null;

      if (!resultado?.gravado) {
        setAvisoDaIa(
          resultado?.motivo ??
            (pausar ? "A Helô não foi pausada." : "A Helô não foi reativada."),
        );
        return;
      }

      setIaPausada(resultado.iaPausada ?? pausar);
      setPausa(resultado.pausa ?? null);
    } catch {
      setAvisoDaIa("Não deu para falar com o servidor. Tente de novo.");
    } finally {
      setMudandoIa(false);
    }
  }

  return (
    /*
      A tela inteira cabe na altura disponível: o cabeçalho do lead fica preso
      no topo e a linha das colunas ocupa o resto. Nada aqui faz a área de
      conteúdo rolar — quem rola é o que está dentro de cada cartão.

      `lg:h-full` e não só `min-h-full`: a altura precisa ser definida para o
      `h-full` da conversa ter contra o que resolver. Com altura indefinida, o
      bloco de mensagens cresce com o conteúdo em vez de rolar por dentro, e
      volta a empurrar a área inteira — foi o que aconteceu no primeiro teste.

      Abaixo de `lg` fica só o piso: as colunas empilham e a área rola.
    */
    <div className="flex min-h-full flex-col gap-5 lg:h-full">
      {/*
        Cabeçalho, em duas linhas compactas.

        Linha 1: voltar, identificação do lead e a clínica. A clínica ganhou
        um chip próprio, separado do nome por `gap`, não por "·" solto no
        meio do texto: um nome de lead comprido não empurra mais a clínica
        pra fora da leitura.

        Linha 2: à esquerda, as ações que o CRC usa a cada atendimento — Criar
        tarefa continua verde e em primeiro porque é a ação prioritária;
        Ligar e Ligar pelo WhatsApp são visualmente secundários e equivalentes
        entre si. À direita, uma única fileira — a etapa (informação de
        estado, por isso o selo, nunca um botão), o estado da Helô e, com
        respiro extra antes dele, Marcar como perdido — todos com a mesma
        altura, para não lerem como controles soltos uns sobre os outros.
      */}
      <div className="shrink-0 rounded-card border border-black/10 bg-herval-branco px-5 py-4 shadow-card">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <Link
            href="/atendimento"
            aria-label="Voltar para Atendimento"
            title="Voltar para Atendimento"
            className="inline-flex shrink-0 items-center text-black/45 transition-colors hover:text-herval-preto"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="min-w-0 truncate text-lg font-extrabold tracking-tight text-herval-preto">
            {lead.lead}
          </h1>
          <span className="shrink-0 text-sm font-medium text-black/45">
            {lead.telefone}
          </span>
          <span className="inline-flex shrink-0 items-center rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-bold text-black/60">
            {lead.nomeDaClinica}
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/*
              O único lugar onde a tarefa é criada: aqui o lead e a clínica já
              estão decididos pela tela, então criar a tarefa é escolher de quem
              ela é, para quando e por quê. Com vários clientes cadastrados, uma
              lista de leads solta não diz de quem é o lead — e é no meio da
              conversa que se descobre que precisa retornar na quinta às 14:30.
            */}
            <button
              ref={botaoTarefaRef}
              type="button"
              onClick={() => {
                setCriandoTarefa((aberto) => !aberto);
                setMarcandoPerdido(false);
              }}
              aria-expanded={criandoTarefa}
              className="inline-flex items-center gap-1.5 rounded-full bg-herval-verde px-4 py-2 text-xs font-extrabold text-herval-preto transition-colors hover:bg-herval-verdeEscuro"
            >
              <ListPlus className="h-3.5 w-3.5" />
              Criar tarefa
            </button>

            {/*
              Ligar e Ligar pelo WhatsApp: só a aparência por enquanto. Nenhum
              dos dois faz nada ao clicar — a ligação depende de uma API que
              ainda não está ativa neste ambiente. Quando estiver, o
              comportamento entra aqui sem mexer na aparência.
            */}
            <button
              type="button"
              title="Ligar"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-herval-preto px-4 py-2 text-xs font-extrabold text-herval-branco transition-colors hover:border-black/30"
            >
              <Phone className="h-3.5 w-3.5" />
              Ligar
            </button>
            <button
              type="button"
              title="Ligar pelo WhatsApp"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-[#CAF3C2] px-4 py-2 text-xs font-extrabold text-herval-preto transition-colors hover:border-black/30"
            >
              <IconeWhatsApp className="h-3.5 w-3.5" />
              WhatsApp
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/*
              A etapa é informação de estado — por isso o selo, nunca um
              botão. Entra na mesma fileira e com a mesma altura de Helô
              ativa/pausada e Marcar como perdido, para o canto direito ler
              como um grupo único, não como controles soltos uns sobre os
              outros.
            */}
            {/*
              O selo da etapa também troca a etapa, com as mesmas regras do
              Funil (motivo em Venda Perdida, venda registrada em Venda Ganha).
            */}
            {etapa && (
              <TrocarEtapa
                leadId={lead.id}
                etapa={etapa}
                aoMovido={setEtapa}
                aoPedirVenda={() => {
                  setVendasRegistrando(true);
                  setVendasAbertas(true);
                  setCriandoTarefa(false);
                  setMarcandoPerdido(false);
                }}
              />
            )}

            {/*
              Ligar e desligar a Helô neste lead.

              O rótulo diz o estado, e não a ação: "Helô ativa" com o botão
              verde é o que está acontecendo agora, e clicar pausa. Um botão
              escrito "Pausar" diria a ação e deixaria o estado por adivinhar —
              e aqui o estado é a informação que importa antes de responder.

              Pausada usa borda visível e o mesmo peso de texto da ativa, não
              opacidade reduzida: reduzida lê como desabilitado, e o botão
              pausado pode ser clicado igual ao ativo.

              Quem pausou e a que horas não fica aqui: fica no Log, que é onde
              o histórico do atendimento mora.
            */}
            {ehAdmin && (
              <button
                type="button"
                onClick={alternarIa}
                disabled={mudandoIa}
                aria-pressed={iaPausada}
                title={
                  iaPausada
                    ? "A Helô está pausada neste lead. Clique para reativar."
                    : "A Helô está atendendo este lead. Clique para pausar."
                }
                className={[
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-extrabold transition-colors disabled:opacity-60",
                  iaPausada
                    ? "border border-black/20 bg-herval-branco text-black/70 hover:border-black/35"
                    : "bg-herval-verde/15 text-herval-preto hover:bg-herval-verde/25",
                ].join(" ")}
              >
                {iaPausada ? (
                  <BotOff className="h-3.5 w-3.5" />
                ) : (
                  <Bot className="h-3.5 w-3.5" />
                )}
                {iaPausada ? "Helô pausada" : "Helô ativa"}
              </button>
            )}

            {/*
              As vendas do lead: registrar, corrigir e apagar, no mesmo modal
              que o Funil usa. Registrar leva o lead para Venda Ganha.
            */}
            <button
              type="button"
              onClick={() => {
                setVendasRegistrando(false);
                setVendasAbertas(true);
                setCriandoTarefa(false);
                setMarcandoPerdido(false);
              }}
              title="Vendas deste lead"
              className={[
                "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-extrabold transition-colors",
                etapa === ETAPA_GANHA
                  ? "bg-herval-verde text-herval-preto hover:bg-herval-verdeEscuro"
                  : "border border-black/15 bg-herval-branco text-herval-preto hover:border-herval-verde",
              ].join(" ")}
            >
              <Trophy className="h-3.5 w-3.5" />
              Vendas
            </button>

            {/*
              Some quando o lead já está perdido: marcar de novo não teria o
              que fazer, e manter o botão ali só convidaria a repetir uma ação
              sem efeito. Reabrir um lead perdido é decisão de negócio fora
              deste trabalho — não implementada aqui.
            */}
            {etapa !== ETAPA_PERDIDA && (
              <button
                type="button"
                onClick={() => {
                  setMarcandoPerdido(true);
                  setCriandoTarefa(false);
                }}
                title="Marcar como perdido"
                aria-label="Marcar como perdido"
                className="ml-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-herval-preto text-herval-vermelho transition-colors hover:bg-black/85"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {avisoDaIa && (
          <p className="mt-3 rounded-controle bg-herval-vermelho/10 px-3 py-2 text-xs font-bold text-herval-vermelho">
            {avisoDaIa}
          </p>
        )}
      </div>

      {/*
        Painel de "Criar tarefa", sobreposto à direita — não mais dentro do
        cabeçalho. O fundo semi-transparente deixa a conversa visível atrás,
        sem redimensionar nem deslocar o grid de três colunas abaixo. Fecha
        clicando fora, em Esc ou no X do próprio `FormularioDeTarefa`
        (inalterado: mesmos campos, mesmo comportamento de sempre).
      */}
      {criandoTarefa && (
        <div
          role="presentation"
          className="fixed inset-0 z-40 flex justify-end bg-black/30"
          onClick={() => setCriandoTarefa(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="h-full w-full max-w-md overflow-y-auto bg-herval-branco p-5 shadow-card"
            onClick={(evento) => evento.stopPropagation()}
          >
            <FormularioDeTarefa
              leadFixo={{ id: lead.id, nome: lead.lead }}
              aoFechar={() => setCriandoTarefa(false)}
            />
          </div>
        </div>
      )}

      {marcandoPerdido && (
        <MarcarComoPerdido
          leadId={lead.id}
          leadNome={lead.lead}
          aoFechar={() => setMarcandoPerdido(false)}
          aoMarcado={() => {
            setEtapa(ETAPA_PERDIDA);
            setMarcandoPerdido(false);
          }}
        />
      )}

      {vendasAbertas && (
        <VendasDoLead
          leadId={lead.id}
          leadNome={lead.lead}
          comecarRegistrando={vendasRegistrando}
          aoFechar={() => setVendasAbertas(false)}
          // Registrar venda leva o lead para Venda Ganha no servidor; o selo
          // acompanha assim que a gravação confirma, sem esperar a leitura
          // automática. Corrigir ou apagar não mexe na etapa.
          aoMudar={(_vendas, registrou) => {
            if (registrou) setEtapa(ETAPA_GANHA);
          }}
        />
      )}

      {/*
        As três colunas dividem uma altura só.

        Antes cada uma terminava onde seu conteúdo acabava, e a do meio tinha
        altura fixa: com pouca coisa nas laterais sobrava um vazio grande ao
        lado da conversa, e com muita nota a coluna da esquerda passava do fim
        dela. Agora a linha inteira tem a altura da conversa e cada coluna rola
        por dentro — o que passa do limite vira rolagem, não vira página.

        A altura vem do espaço que sobra, e não de uma conta com `100vh`: a
        moldura já não rola, então basta ocupar o que restou.

        Só a partir de `lg`. Abaixo disso as colunas ficam empilhadas, uma
        embaixo da outra, e prender altura ali só esconderia conteúdo.
      */}
      <div className="grid gap-5 lg:min-h-[26rem] lg:flex-1 lg:grid-cols-[18rem_minmax(0,1fr)_18rem]">
        {/*
          Coluna esquerda, na ordem da referência (Mavi): identidade do lead
          primeiro — inicial em círculo, nome, telefone, origem — e as notas
          internas logo abaixo.

          Nenhum dos dois cartões estica para o fim da linha. Esticar era o
          que criava o vazio branco: com uma nota só, o cartão ia até embaixo
          e sobrava meio metro de nada. Agora cada cartão tem a altura do seu
          conteúdo e a coluna acaba onde acaba, como na referência.

          A coluna também não rola por fora. Quem rola, quando precisa, é a
          lista de notas por dentro do seu próprio cartão — assim o campo de
          escrever e o botão de salvar nunca saem da vista.
        */}
        <div className="flex flex-col gap-5">
          <section className="rounded-card border border-black/10 bg-herval-branco p-5 shadow-card">
            <div className="flex flex-col items-center">
              <div
                aria-hidden
                className="flex h-14 w-14 items-center justify-center rounded-full bg-black/[0.05] text-xl font-extrabold text-black/45"
              >
                {/* Inicial do nome. "?" quando o lead ainda não tem nome. */}
                {lead.lead.trim().charAt(0).toUpperCase() || "?"}
              </div>
              {/*
                O nome chega do perfil do WhatsApp e pode vir errado ou
                incompleto; a CRC corrige aqui mesmo (lápis ao lado do nome).
              */}
              <NomeDoLeadEditavel leadId={lead.id} nome={lead.lead} />
            </div>

            <div className="mt-4 space-y-2.5 text-sm text-black/70">
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-black/35" />
                <span className="min-w-0 truncate">{lead.telefone}</span>
              </p>
              <p className="flex items-center gap-2">
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-black/35" />
                <span className="min-w-0 truncate">
                  {lead.origem?.trim() ? lead.origem : "—"}
                </span>
              </p>
            </div>
          </section>

          <section className="flex flex-col rounded-card border border-black/10 bg-herval-branco p-5 shadow-card">
            <h2 className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-black/45">
              <StickyNote className="h-3.5 w-3.5" />
              Notas internas ({notas.length})
            </h2>

            {notas.length === 0 ? (
              <p className="mt-3 text-sm font-medium text-black/55">
                Nenhuma nota ainda.
              </p>
            ) : (
              /*
                Teto em vez de piso: a lista cresce com as notas até 18rem e só
                então passa a rolar por dentro. Era `flex-1` com piso de 7rem —
                o que esticava o cartão até o fim da coluna e deixava um vazio
                branco embaixo de uma nota só.
              */
              <ul className="mt-3 max-h-[18rem] space-y-3 overflow-y-auto">
                {notas.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-controle border border-black/10 p-3"
                  >
                    <div className="flex items-center gap-2 text-[11px] font-bold text-black/50">
                      <span className="max-w-[11rem] truncate text-herval-preto">
                        {item.autor}
                      </span>
                      <span>{tempoRelativo(item.minutosAtras)}</span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-black/70">
                      {item.texto}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            <textarea
              rows={3}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Escrever uma nota. O lead nunca vê isto."
              className="mt-3 w-full shrink-0 resize-none rounded-controle border border-black/15 bg-herval-branco px-3 py-2 text-sm text-herval-preto outline-none transition-colors placeholder:text-black/35 focus:border-herval-verde focus:ring-2 focus:ring-herval-verde/25"
            />

            {avisoDaNota && (
              <p className="mt-2 shrink-0 rounded-controle bg-herval-vermelho/10 px-3 py-2 text-xs font-medium text-herval-preto">
                {avisoDaNota}
              </p>
            )}

            <button
              type="button"
              disabled={nota.trim() === "" || salvandoNota}
              onClick={salvarNota}
              className="mt-2 w-full shrink-0 rounded-full bg-herval-verde px-4 py-2 text-xs font-extrabold text-herval-preto transition-colors hover:bg-herval-verdeEscuro disabled:cursor-not-allowed disabled:bg-black/10 disabled:text-black/35"
            >
              {salvandoNota ? "Salvando…" : "Salvar nota"}
            </button>
          </section>
        </div>

        {/*
          Coluna central: a conversa.

          A altura é fixa de propósito. Enquanto era só `min-h`, o bloco crescia
          junto com a conversa e a página inteira ia junto: num lead com vinte e
          três mensagens, o CRC precisava rolar a página toda para achar a caixa
          de resposta, que ficava lá embaixo. Com altura definida, quem rola é a
          lista de mensagens, e cabeçalho e caixa de envio ficam sempre à vista —
          como em qualquer aplicativo de mensagem.

          O `min-h` continua como piso para telas baixas, onde `100dvh` menos o
          cabeçalho sobraria pouco demais para ler qualquer coisa.

          A conta usa `dvh`, não `vh`. No celular as duas medidas são
          diferentes: `100vh` é a tela como se a barra do navegador não
          existisse, e `100dvh` é o que está de fato visível agora. Com `vh`, a
          caixa de mensagens nascia mais alta do que a tela, e o fim da
          conversa — justamente a mensagem mais recente, e a caixa de responder
          — ficava embaixo da barra do Safari. A moldura do painel já usava
          `100dvh`; esta conta era a única que ainda discordava dela.

          A partir de `lg` quem manda na altura é a linha das três colunas, e
          aqui basta ocupá-la inteira.

          `order-first` é só no celular. Empilhadas, as três colunas ficavam na
          ordem do código: dados do lead, todas as notas internas, e só então a
          conversa — era preciso rolar por tudo isso para chegar na mensagem,
          que é o motivo de abrir esta tela. No telefone a conversa vem
          primeiro e o resto fica abaixo dela; de `lg` para cima a ordem volta
          a ser a das colunas, onde nada disso está empilhado.
        */}
        <section className="order-first flex h-[calc(100dvh-15rem)] min-h-[26rem] flex-col rounded-card border border-black/10 bg-herval-branco shadow-card lg:order-none lg:h-full lg:min-h-0">
          <h2 className="shrink-0 border-b border-black/10 px-5 py-4 text-[11px] font-bold uppercase tracking-wide text-black/45">
            Conversa
          </h2>

          <div
            ref={areaDaConversa}
            className="flex-1 space-y-4 overflow-y-auto p-5"
          >
            {conversa.length === 0 ? (
              <p className="text-sm font-medium text-black/55">
                Ainda não houve nenhuma mensagem com este lead.
              </p>
            ) : (
              conversa.map((mensagem) => {
                const doLead = ehDoLead(mensagem);
                return (
                  <div
                    key={mensagem.id}
                    className={doLead ? "flex" : "flex justify-end"}
                  >
                    <div className="max-w-[80%]">
                      <div
                        className={[
                          "flex flex-wrap items-center gap-2",
                          doLead ? "" : "justify-end",
                        ].join(" ")}
                      >
                        <span
                          className={[
                            "max-w-[13rem] truncate text-[11px] font-bold tracking-wide text-black/45",
                            // O nome de quem responde vem do login e pode ser
                            // um e-mail, enquanto o perfil não tem nome
                            // preenchido: em caixa alta isso fica ilegível.
                            doLead ? "uppercase" : "",
                          ].join(" ")}
                        >
                          {doLead
                            ? lead.lead.split(" ")[0]
                            : (mensagem.remetente.nome ??
                              mensagem.remetente.tipo)}
                        </span>
                        <span className="text-[11px] font-medium text-black/40">
                          {tempoRelativo(mensagem.minutosAtras)}
                        </span>
                        {ehMidia(mensagem.formato) && (
                          <span className="rounded-full border border-black/15 px-2 py-0.5 text-[10px] font-bold text-black/50">
                            {formatosDeMidia[mensagem.formato].curto}
                          </span>
                        )}
                      </div>

                      <p
                        className={[
                          "mt-1 flex items-center gap-2 rounded-controle px-3.5 py-2.5 text-sm leading-relaxed",
                          doLead
                            ? "bg-black/[0.05] text-black/75"
                            : "bg-herval-verde/15 text-herval-preto",
                          // Sem texto, a bolha vira um rótulo do que chegou.
                          mensagem.texto.trim() === ""
                            ? "italic text-black/55"
                            : "",
                        ].join(" ")}
                      >
                        {mensagem.texto.trim() === "" &&
                          ehMidia(mensagem.formato) &&
                          (() => {
                            const Icone = iconeDoFormato[mensagem.formato];
                            return <Icone className="h-4 w-4 shrink-0" />;
                          })()}
                        {textoVisivel(mensagem)}
                      </p>

                      {ehMidia(mensagem.formato) && (
                        <Midia
                          mensagemId={mensagem.id}
                          leadId={lead.id}
                          formato={mensagem.formato}
                          doLead={doLead}
                        />
                      )}

                      {mensagem.regra && (
                        <p className="mt-1 text-right text-[11px] font-medium text-black/40">
                          {mensagem.regra}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {aviso && (
            <p className="mx-4 rounded-controle bg-herval-vermelho/10 px-3 py-2 text-xs font-medium text-herval-preto">
              {aviso}
            </p>
          )}

          {avisoDeEnvio && (
            <p className="mx-4 rounded-controle bg-herval-verde/15 px-3 py-2 text-xs font-medium text-herval-preto">
              {avisoDeEnvio}
            </p>
          )}

          {!envioConfigurado && (
            <p className="mx-4 mt-2 rounded-controle bg-black/[0.05] px-3 py-2 text-xs font-medium text-black/65">
              O envio ainda não está ligado neste ambiente. Dá para ler a
              conversa e escrever notas, mas não responder ao lead por aqui.
            </p>
          )}

          <div className="shrink-0 border-t border-black/10 p-4">
            {/* O arquivo escolhido, antes de sair. Dá para desistir. */}
            {arquivo && (
              <div className="mb-2 flex items-center gap-2 rounded-controle bg-herval-verde/10 px-3 py-2">
                <Paperclip className="h-3.5 w-3.5 shrink-0 text-black/50" />
                <span className="min-w-0 flex-1 truncate text-xs font-bold text-herval-preto">
                  {arquivo.name}
                </span>
                <span className="shrink-0 text-[11px] font-medium text-black/45">
                  {(arquivo.size / 1024 / 1024).toFixed(1)} MB
                </span>
                <button
                  type="button"
                  onClick={() => setArquivo(null)}
                  aria-label="Tirar o arquivo"
                  className="shrink-0 rounded-full p-0.5 text-black/40 transition-colors hover:bg-black/10 hover:text-herval-preto"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <label
                className={[
                  "inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-controle border border-black/15 text-black/50 transition-colors hover:border-herval-verde hover:text-herval-preto",
                  !envioConfigurado || enviando || gravando
                    ? "pointer-events-none opacity-40"
                    : "",
                ].join(" ")}
                title="Anexar imagem, áudio ou vídeo"
              >
                <Paperclip className="h-4 w-4" />
                <input
                  type="file"
                  accept={ACEITOS}
                  disabled={!envioConfigurado || enviando || gravando}
                  onChange={(e) => {
                    setArquivo(e.target.files?.[0] ?? null);
                    setAviso(null);
                    // Limpa o campo para dar para escolher o mesmo arquivo de
                    // novo depois de removê-lo — sem isso o `change` não
                    // dispara na segunda vez.
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>

              {/* Modelos: templates ativos da clínica, escolhidos e enviados de uma vez. */}
              <ModelosDoChat
                leadId={lead.id}
                desabilitado={!envioConfigurado || enviando || gravando}
                aoEnviar={(texto) => {
                  setAviso(null);
                  setAvisoDeEnvio(texto);
                }}
                aoFalhar={(texto) => {
                  setAvisoDeEnvio(null);
                  setAviso(texto);
                }}
              />

              {/*
                Gravar nota de voz. Um clique começa, outro termina — e não
                "segurar para falar": segurar obriga a manter o mouse parado
                enquanto se procura a informação na tela, que é justamente o
                que o CRC faz enquanto fala com o lead.
              */}
              <button
                type="button"
                onClick={() =>
                  gravando ? gravador.parar() : gravador.gravar()
                }
                disabled={
                  !envioConfigurado ||
                  enviando ||
                  gravador.estado === "indisponivel"
                }
                title={gravando ? "Parar a gravação" : "Gravar nota de voz"}
                aria-label={
                  gravando ? "Parar a gravação" : "Gravar nota de voz"
                }
                className={[
                  "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-controle border px-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  gravando
                    ? "border-herval-vermelho bg-herval-vermelho/10 text-herval-vermelho"
                    : "w-11 border-black/15 px-0 text-black/50 hover:border-herval-verde hover:text-herval-preto",
                ].join(" ")}
              >
                {gravando ? (
                  <>
                    <MicOff className="h-4 w-4 shrink-0" />
                    <span className="tabular-nums">
                      {duracaoEmMinutos(gravador.segundos)}
                    </span>
                  </>
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>

              <textarea
                rows={2}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                disabled={!envioConfigurado}
                placeholder={
                  envioConfigurado
                    ? arquivo
                      ? "Legenda do arquivo (opcional)"
                      : "Assumir a conversa e responder como CRC"
                    : "Envio indisponível neste ambiente"
                }
                className="flex-1 resize-none rounded-controle border border-black/15 bg-herval-branco px-3.5 py-2.5 text-sm text-herval-preto outline-none transition-colors placeholder:text-black/35 focus:border-herval-verde focus:ring-2 focus:ring-herval-verde/25 disabled:cursor-not-allowed disabled:bg-black/[0.03]"
              />

              <button
                type="button"
                disabled={
                  (texto.trim() === "" && !arquivo) ||
                  enviando ||
                  gravando ||
                  !envioConfigurado
                }
                onClick={enviar}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-herval-verde px-5 py-2.5 text-sm font-extrabold text-herval-preto transition-colors hover:bg-herval-verdeEscuro disabled:cursor-not-allowed disabled:bg-black/10 disabled:text-black/35"
              >
                <Send className="h-4 w-4" />
                {enviando ? "Enviando…" : "Enviar"}
              </button>
            </div>
          </div>
        </section>

        {/* Coluna direita: as quatro abas */}
        <div className="flex flex-col gap-5 lg:min-h-0">
          {/*
            As quatro abas, iguais às de antes. Agenda e Ligações seguem com os
            dados de exemplo e a mesma aparência; Clínica e Histórico leem o
            banco.

            O cartão ocupa a coluna inteira, como o da conversa: as abas ficam
            presas no topo e só o conteúdo rola. Assim trocar de aba não muda a
            altura da coluna — antes, sair da Agenda para o Log fazia o cartão
            crescer e a página inteira se mexer embaixo dele.
          */}
          <section className="flex flex-1 flex-col rounded-card border border-black/10 bg-herval-branco shadow-card lg:min-h-0">
            <div className="flex shrink-0 gap-1 border-b border-black/10 px-2 pt-3">
              {abasDoAtendimento.map((opcao) => {
                const ativa = opcao === aba;
                return (
                  <button
                    key={opcao}
                    type="button"
                    onClick={() => setAba(opcao)}
                    aria-current={ativa}
                    className={[
                      "relative rounded-t-controle px-3 py-2 text-xs font-bold transition-colors",
                      ativa
                        ? "bg-herval-verde/15 text-herval-preto"
                        : "text-black/50 hover:text-herval-preto",
                    ].join(" ")}
                  >
                    {opcao}
                    {/* Segunda pista visual da aba ativa, além do fundo. */}
                    {ativa && (
                      <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-herval-verde" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-5 lg:min-h-0">
              {aba === "Agenda" && (
                <>
                  <AbaAgenda
                    leadId={lead.id}
                    leadNome={lead.lead}
                    unidades={unidades}
                    equipe={equipe}
                    procedimentos={especialidades}
                    consultas={consultas}
                    remarcacoes={remarcacoes}
                    ehAdmin={ehAdmin}
                    aberto={agendamentoAberto}
                    aoAlternar={setAgendamentoAberto}
                  />
                  <FichaDoAtendimento especialidades={especialidades} />
                </>
              )}
              {aba === "Ligações" && <AbaLigacoes ligacoes={chamadas} />}
              {aba === "Clínica" && (
                <FichaDaClinica
                  clinica={clinica}
                  nome={lead.nomeDaClinica}
                  origem={lead.origem}
                  anuncio={lead.anuncio}
                  minutosAtras={lead.minutosAtras}
                  procedimentos={especialidades}
                />
              )}
              {aba === "Log" && <Historico eventos={linhaDoTempo} />}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/**
 * Quem é este atendimento: o cliente, a clínica e o que ela atende.
 *
 * Fica na aba Agenda, logo abaixo do botão de agendar e da consulta marcada
 * (ou do aviso de que ainda não há uma), porque é ali que a informação é
 * usada — na hora de marcar, o CRC precisa saber qual procedimento, quanto
 * dura e onde é.
 *
 * Nome e telefone do lead não aparecem aqui: já estão no cabeçalho da
 * conversa, acima. Nome e endereço da clínica também não: já têm aba própria
 * ("Clínica", ao lado de "Ligações") — repetir os dois neste painel era
 * informação duplicada, não uma segunda forma de usá-la.
 *
 * Preço não aparece, aqui nem em lugar nenhum: o sistema não guarda nem exibe
 * valor de nada. Quanto custa é assunto da clínica, fora deste painel.
 *
 * O profissional não aparece aqui. Quando esta ficha foi escrita era porque não
 * havia onde buscá-lo; hoje há — `profissionais`, ligado à unidade por
 * `profissional_unidades` — e o motivo passou a ser outro: um lead chega para a
 * clínica, não para a unidade, e uma clínica pode ter várias. Mostrar todo mundo
 * que atende em qualquer unidade dela faria o CRC oferecer um profissional que
 * não está no endereço que ele acabou de informar ao lead. Enquanto o
 * agendamento não escolher a unidade, não há resposta certa para exibir.
 */
function FichaDoAtendimento({
  especialidades,
}: {
  especialidades: EspecialidadeDaClinica[];
}) {
  return (
    <div className="mt-4 space-y-4 border-t border-black/10 pt-4">
      <div>
        <h3 className="text-[11px] font-bold uppercase tracking-wide text-black/45">
          Especialidades ({especialidades.length})
        </h3>

        {especialidades.length === 0 ? (
          <p className="mt-1 text-xs font-medium text-black/40">
            Esta clínica não tem especialidade ativa cadastrada.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {especialidades.map((e) => (
              <li
                key={e.id}
                className={[
                  "rounded-controle px-2.5 py-1.5",
                  // A que o lead procurou fica marcada: é por ela que a
                  // conversa começou.
                  e.doInteresseDoLead
                    ? "bg-herval-verde/15"
                    : "bg-black/[0.04]",
                ].join(" ")}
              >
                <span className="text-xs font-bold text-herval-preto">
                  {e.nome}
                </span>
                <p className="text-[11px] font-medium text-black/45">
                  {e.duracaoMinutos} min
                  {e.doInteresseDoLead ? " · interesse do lead" : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * O arquivo de uma mensagem de mídia, dentro da bolha.
 *
 * A fonte é sempre a nossa rota, nunca a URL que o WhatsApp mandou: aquelas
 * vêm criptografadas e só a Evolution sabe abrir. A rota busca na hora e
 * devolve os bytes.
 *
 * Quando a mídia não está disponível — Evolution já apagou, ou a mensagem é
 * anterior a este recurso e não tem id guardado — a bolha mostra um aviso
 * discreto com "Tentar de novo". Antes o elemento sumia em silêncio e a
 * conversa parecia só ter o rótulo, sem como saber que havia um arquivo.
 */
function Midia({
  mensagemId,
  leadId,
  formato,
  doLead,
}: {
  mensagemId: number;
  leadId: number;
  formato: FormatoDeMidia;
  doLead: boolean;
}) {
  const [falhou, setFalhou] = useState(false);
  // Muda a cada "Tentar de novo": o navegador não reaproveita a tentativa que
  // falhou, e o elemento é remontado.
  const [tentativa, setTentativa] = useState(0);

  const alinhamento = doLead ? "" : "ml-auto";

  if (falhou) {
    return (
      <p
        className={`mt-1.5 flex w-fit max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-controle border border-dashed border-black/20 px-3 py-2 text-xs font-medium text-black/55 ${alinhamento}`}
      >
        Não foi possível carregar {formato === "audio" ? "o áudio" : formato === "video" ? "o vídeo" : "a imagem"}.
        <button
          type="button"
          onClick={() => {
            setFalhou(false);
            setTentativa((n) => n + 1);
          }}
          className="font-extrabold text-herval-preto underline underline-offset-2 hover:text-black/70"
        >
          Tentar de novo
        </button>
      </p>
    );
  }

  const fonte = `/api/crc/midia?mensagemId=${mensagemId}&leadId=${leadId}${tentativa > 0 ? `&t=${tentativa}` : ""}`;

  if (formato === "imagem") {
    return (
      // A imagem é do WhatsApp e não tem dimensão conhecida antes de chegar;
      // `next/image` exigiria width e height, e chutá-los distorceria a foto.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={fonte}
        alt="Imagem enviada na conversa"
        onError={() => setFalhou(true)}
        className={`mt-1.5 max-h-72 rounded-controle border border-black/10 object-contain ${alinhamento}`}
      />
    );
  }

  if (formato === "video") {
    return (
      <video
        src={fonte}
        controls
        preload="metadata"
        onError={() => setFalhou(true)}
        className={`mt-1.5 max-h-72 w-full rounded-controle border border-black/10 ${alinhamento}`}
      />
    );
  }

  return (
    <PlayerDeAudio
      fonte={fonte}
      alinhamento={alinhamento}
      aoFalhar={() => setFalhou(true)}
    />
  );
}

const VELOCIDADES = [1, 1.5, 2] as const;

/** Áudio com controle de velocidade, como no WhatsApp: 1x, 1,5x e 2x. */
function PlayerDeAudio({
  fonte,
  alinhamento,
  aoFalhar,
}: {
  fonte: string;
  alinhamento: string;
  aoFalhar: () => void;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [velocidade, setVelocidade] = useState<(typeof VELOCIDADES)[number]>(1);

  function trocar() {
    const proxima =
      VELOCIDADES[(VELOCIDADES.indexOf(velocidade) + 1) % VELOCIDADES.length];
    setVelocidade(proxima);
    if (ref.current) ref.current.playbackRate = proxima;
  }

  return (
    <div className={`mt-1.5 flex w-full max-w-[20rem] items-center gap-2 ${alinhamento}`}>
      <audio
        ref={ref}
        src={fonte}
        controls
        preload="metadata"
        onError={aoFalhar}
        // O navegador volta a 1x quando carrega outro trecho; reaplica.
        onPlay={(e) => {
          e.currentTarget.playbackRate = velocidade;
        }}
        className="min-w-0 flex-1"
      />
      <button
        type="button"
        onClick={trocar}
        aria-label={`Velocidade do áudio: ${velocidade === 1.5 ? "1,5" : velocidade}x. Clique para trocar.`}
        className="shrink-0 rounded-full border border-black/15 bg-herval-branco px-2.5 py-1 text-xs font-extrabold text-herval-preto transition-colors hover:border-herval-verde"
      >
        {velocidade === 1.5 ? "1,5" : velocidade}x
      </button>
    </div>
  );
}

/**
 * A ficha da clínica, lida do banco — os seis blocos que a referência (Mavi)
 * trouxe, preenchidos com os campos reais da Helô.
 *
 * Não reaproveita a `AbaClinica` original porque aquela recebe a clínica da
 * base de exemplo, com campos que a tabela `clinicas` não tem. O conteúdo
 * aqui é o que existe de verdade, montado em cima da mesma `FichaDaEstrategia`
 * que a tela de Estratégia do Cliente usa — ver `fichaDaEstrategia.ts`. Não é
 * tela de edição: quem muda estes campos é a Estratégia do Cliente ou o
 * Cadastro, e um link para lá seria o próximo passo, não este.
 *
 * Preço de procedimento não aparece aqui, só a faixa de valor médio
 * aproximado — mesma regra de `FichaDoAtendimento`, ao lado. A única exceção
 * é o valor da consulta de avaliação, no último bloco: não é procedimento, é
 * o preço que a própria clínica decidiu cobrar pela avaliação.
 */
function FichaDaClinica({
  clinica,
  nome,
  origem,
  anuncio,
  minutosAtras,
  procedimentos,
}: {
  clinica: FichaDaEstrategia | null;
  nome: string;
  origem: string;
  anuncio: string | null;
  minutosAtras: number;
  procedimentos: EspecialidadeDaClinica[];
}) {
  if (!clinica) {
    return (
      <p className="text-sm font-medium text-black/55">
        A clínica deste lead ({nome}) não está no cadastro.
      </p>
    );
  }

  const nomeDoProcedimento = new Map(procedimentos.map((p) => [p.id, p.nome]));

  const faixaEtaria = formatarFaixaEtaria(
    clinica.faixaEtariaDe,
    clinica.faixaEtariaAte,
  );

  return (
    <div className="space-y-4 text-sm">
      <div className="rounded-controle border border-black/10 p-4">
        <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-black/45">
          <Building2 className="h-3.5 w-3.5" />
          Informações da clínica
        </h3>
        <p className="mt-2.5 text-sm font-extrabold text-herval-preto">
          {clinica.nome}
        </p>
        {/*
          Mesmo padrão da referência (Mavi): o bloco de endereço é texto
          corrido empilhado, sem rótulo em coluna. É o dado que o CRC mais
          confere no meio de um atendimento, e sem os rótulos "Endereço" e
          "Horário" ele é lido de relance. A cidade desceu do cabeçalho para
          cá, como na referência — continua aparecendo uma vez só.
        */}
        <div className="mt-2.5 rounded-controle bg-black/[0.03] p-3 text-sm leading-relaxed text-black/70">
          <p>{clinica.endereco?.trim() ? clinica.endereco : "—"}</p>
          {clinica.cidade?.trim() ? <p>{clinica.cidade}</p> : null}
        </div>
        {/*
          O horário não existe na referência (Mavi). Fica em caixa cinza
          própria, abaixo da do endereço, para não ser lido como parte dele.
          Sempre visível, com "—" quando a clínica ainda não cadastrou: é
          informação que o CRC precisa poder conferir, e a ausência dela é em
          si um aviso de cadastro incompleto.
        */}
        <div className="mt-2 rounded-controle bg-black/[0.03] p-3 text-sm leading-relaxed text-black/70">
          <p>
            {clinica.horarioDeFuncionamento?.trim()
              ? clinica.horarioDeFuncionamento
              : "—"}
          </p>
        </div>
      </div>

      <SecaoDaFicha titulo="Informações importantes" icone={Info}>
        {/*
          Mesmo tratamento dado ao endereço e ao horário: texto corrido em
          caixa cinza, sem o rótulo "Descrição" em coluna. É texto longo, e
          em duas colunas ele ficava espremido. "—" quando não cadastrado.
        */}
        <div className="rounded-controle bg-black/[0.03] p-3 text-sm leading-relaxed text-black/70">
          <p>{clinica.descricao?.trim() ? clinica.descricao : "—"}</p>
        </div>
        <div className="mt-3">
          <p className="text-xs font-bold text-black/45">
            Procedimentos / tratamentos
          </p>
          {procedimentos.length === 0 ? (
            <p className="mt-1.5 text-xs font-medium text-black/40">
              Nenhum procedimento ativo cadastrado para esta clínica.
            </p>
          ) : (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {procedimentos.map((p) => (
                <span
                  key={p.id}
                  className="rounded-full bg-black/[0.05] px-2.5 py-1 text-xs font-bold text-herval-preto"
                >
                  {p.nome}
                </span>
              ))}
            </div>
          )}
        </div>
      </SecaoDaFicha>

      <SecaoDaFicha titulo="Condições oferecidas" icone={Wallet}>
        <dl className="space-y-2.5">
          <Dado
            rotulo="Parcelamento"
            valor={
              clinica.parcelamentoMaximo === null
                ? null
                : `Até ${clinica.parcelamentoMaximo}x`
            }
          />
          <Dado
            rotulo="Pagamento"
            valor={
              clinica.formasDePagamento.length === 0
                ? null
                : clinica.formasDePagamento.join(", ")
            }
          />
          <Dado
            rotulo="Boleto"
            valor={clinica.formasDePagamento.includes("Boleto") ? "Sim" : "Não"}
          />
          <Dado
            rotulo="Convênios"
            valor={
              clinica.convenios.length === 0
                ? null
                : clinica.convenios.map((c) => c.nome).join(", ")
            }
          />
        </dl>
        <div className="mt-3">
          <p className="text-xs font-bold text-black/45">Valores médios</p>
          {clinica.valoresMedios.length === 0 ? (
            <p className="mt-1.5 text-xs font-medium text-black/40">
              Nenhuma faixa cadastrada — a equipe confirma o valor.
            </p>
          ) : (
            <ul className="mt-1.5 space-y-1">
              {clinica.valoresMedios.map((faixa) => (
                <li
                  key={faixa.especialidadeId}
                  className="text-xs font-medium text-black/70"
                >
                  <span className="font-bold text-herval-preto">
                    {nomeDoProcedimento.get(faixa.especialidadeId) ??
                      "Procedimento"}
                    :
                  </span>{" "}
                  {formatarFaixaDeValorMedio(faixa.de, faixa.ate)}
                </li>
              ))}
            </ul>
          )}
        </div>
      </SecaoDaFicha>

      <SecaoDaFicha titulo="Público-alvo" icone={Users}>
        {/*
          Classe, Faixa etária e Principais dores eram texto corrido separado
          por vírgula. Viraram chip, no mesmo padrão que "Procedimentos /
          tratamentos" já usava — consistência visual interna, mesmo dado.
        */}
        <div className="space-y-3">
          <ListaDeChips rotulo="Classe" itens={clinica.classes} />
          <ListaDeChips
            rotulo="Faixa etária"
            itens={faixaEtaria ? [faixaEtaria] : []}
          />
          <ListaDeChips
            rotulo="Principais dores"
            itens={clinica.principaisDores}
          />
        </div>
      </SecaoDaFicha>

      <SecaoDaFicha titulo="Dados do lead" icone={UserRound}>
        <dl className="space-y-2.5">
          <Dado rotulo="Origem" valor={origem} />
          {anuncio && <Dado rotulo="Anúncio" valor={anuncio} />}
          <Dado rotulo="Chegou" valor={tempoRelativoPorExtenso(minutosAtras)} />
        </dl>
      </SecaoDaFicha>

      <SecaoDaFicha titulo="Consulta de avaliação" icone={Stethoscope}>
        {clinica.temAvaliacaoInicial === false ? (
          <p className="text-xs font-medium text-black/55">
            Este cliente não oferece avaliação inicial antes do procedimento.
          </p>
        ) : (
          <dl className="space-y-2.5">
            <Dado
              rotulo="Valor"
              valor={
                clinica.avaliacaoGratuita === true
                  ? "Gratuita"
                  : clinica.avaliacaoValor === null
                    ? null
                    : formatarValorDaAvaliacao(clinica.avaliacaoValor)
              }
            />
            <Dado
              rotulo="On-line"
              valor={consultaOnline(clinica.tipoDeAvaliacao)}
            />
            <Dado
              rotulo="Abate no procedimento"
              valor={simOuNaoOuNulo(clinica.avaliacaoAbateNoProcedimento)}
            />
          </dl>
        )}
      </SecaoDaFicha>
    </div>
  );
}

/**
 * Um bloco da ficha, como cartão próprio — borda arredondada e ícone junto do
 * título, no estilo que a referência (Mavi) usa para separar cada seção.
 * Antes era só uma linha divisória (`border-t`); passou a cartão fechado,
 * sem mudar título, conteúdo nem comportamento de nenhum bloco.
 */
function SecaoDaFicha({
  titulo,
  icone: Icone,
  children,
}: {
  titulo: string;
  icone: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-controle border border-black/10 p-4">
      <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-black/45">
        <Icone className="h-3.5 w-3.5" />
        {titulo}
      </h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

/**
 * Uma lista de valores únicos (classe, faixa etária, dores) como chips — o
 * mesmo padrão visual que "Procedimentos / tratamentos" já usava, aplicado
 * aqui por consistência. Nenhum dado novo: é a mesma lista, só não mais
 * unida por vírgula num texto corrido.
 */
function ListaDeChips({ rotulo, itens }: { rotulo: string; itens: string[] }) {
  return (
    <div>
      <p className="text-xs font-bold text-black/45">{rotulo}</p>
      {itens.length === 0 ? (
        <p className="mt-1.5 text-xs font-medium text-black/40">—</p>
      ) : (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {itens.map((item) => (
            <span
              key={item}
              className="rounded-full bg-black/[0.05] px-2.5 py-1 text-xs font-bold text-herval-preto"
            >
              {item}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Se a consulta de avaliação tem opção on-line.
 *
 * "Ambas" e "Online" respondem "Sim" porque, nos dois casos, a pessoa pode
 * marcar uma avaliação on-line; só "Presencial" responde "Não".
 */
function consultaOnline(tipo: TipoDeAvaliacao | null): string | null {
  if (tipo === null) return null;
  return tipo === "Presencial" ? "Não" : "Sim";
}

function simOuNaoOuNulo(valor: boolean | null): string | null {
  if (valor === null) return null;
  return valor ? "Sim" : "Não";
}

function formatarFaixaEtaria(
  de: number | null,
  ate: number | null,
): string | null {
  if (de === null && ate === null) return null;
  if (de !== null && ate !== null) return `${de} a ${ate} anos`;
  if (de !== null) return `A partir de ${de} anos`;
  return `Até ${ate} anos`;
}

/** A linha do tempo derivada: chegada do lead, falas e notas. */
function Historico({
  eventos,
}: {
  eventos: {
    chave: string;
    minutosAtras: number;
    titulo: string;
    detalhe: string;
  }[];
}) {
  return (
    <div>
      <ul className="space-y-3">
        {eventos.map((evento) => (
          <li key={evento.chave} className="border-l-2 border-black/10 pl-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-bold text-herval-preto">
                {evento.titulo}
              </p>
              <span className="shrink-0 text-[11px] font-medium text-black/40">
                {tempoRelativo(evento.minutosAtras)}
              </span>
            </div>
            <p className="mt-0.5 line-clamp-2 text-xs text-black/60">
              {evento.detalhe}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-3 rounded-controle bg-black/[0.04] px-3 py-2 text-xs text-black/60">
        Mudança de etapa ainda não entra aqui: nada no painel muda a etapa de
        verdade por enquanto.
      </p>
    </div>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string | null }) {
  return (
    <div className="flex gap-2">
      <dt className="w-24 shrink-0 text-xs font-bold text-black/45">
        {rotulo}
      </dt>
      <dd className="min-w-0 flex-1 text-sm text-black/70">
        {valor?.trim() ? valor : "—"}
      </dd>
    </div>
  );
}

function Recado({
  titulo,
  texto,
  tom,
}: {
  titulo: string;
  texto: string;
  tom: "erro" | "neutro";
}) {
  return (
    <div
      className={[
        "rounded-card border bg-herval-branco p-8 shadow-card",
        tom === "erro" ? "border-herval-vermelho/30" : "border-black/10",
      ].join(" ")}
    >
      <h2 className="text-lg font-extrabold tracking-tight text-herval-preto">
        {titulo}
      </h2>
      <p className="mt-2 max-w-xl text-sm font-medium text-black/60">{texto}</p>
      <Link
        href="/atendimento"
        className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-herval-verde px-5 py-2.5 text-sm font-extrabold text-herval-preto transition-colors hover:bg-herval-verdeEscuro"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para o Atendimento
      </Link>
    </div>
  );
}
