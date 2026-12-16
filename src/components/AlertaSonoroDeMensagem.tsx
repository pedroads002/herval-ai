"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { Bell, BellOff } from "lucide-react";

/**
 * Toca um aviso sonoro quando chega mensagem de lead na clínica atendida.
 *
 * Só é montado para o `colaborador_crc` (ver `app/(painel)/layout.tsx`); a rota
 * que ele consulta também recusa os outros papéis. Funciona em qualquer tela do
 * painel, não só no Atendimento, e também com a aba em segundo plano — é
 * justamente aí que o som faz diferença.
 *
 * Como detecta: a cada poucos segundos pergunta o id da última mensagem de
 * lead. Na primeira resposta só guarda o número (abrir o painel não toca nada
 * pelo que já estava lá); depois, se o número subiu, toca uma vez — mesmo que
 * tenham chegado várias. Trocar de clínica no seletor zera essa referência.
 *
 * O som é sintetizado (Web Audio), sem arquivo. Navegador só libera áudio
 * depois de um gesto da pessoa; por isso o contexto é preparado no primeiro
 * clique/tecla. Se mesmo assim estiver bloqueado, o aviso fica em silêncio —
 * nunca estoura erro na tela.
 *
 * A preferência (som ligado/desligado) fica no navegador de cada pessoa.
 */

const INTERVALO_MS = 8_000;
const CHAVE_PREFERENCIA = "helo_som_de_mensagem";

function lerPreferencia(): boolean {
  try {
    return window.localStorage.getItem(CHAVE_PREFERENCIA) !== "desligado";
  } catch {
    return true;
  }
}

// A preferência é lida com `useSyncExternalStore`: o servidor renderiza
// "ligado" e o navegador troca para o valor salvo sem desencontro de hidratação.
const ouvintes = new Set<() => void>();
let preferenciaEmMemoria: boolean | null = null;

function gravarPreferencia(ligado: boolean) {
  preferenciaEmMemoria = ligado;
  try {
    window.localStorage.setItem(CHAVE_PREFERENCIA, ligado ? "ligado" : "desligado");
  } catch {
    // Navegador sem armazenamento: vale só até recarregar.
  }
  ouvintes.forEach((avisar) => avisar());
}

function assinarPreferencia(avisar: () => void) {
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
  };
}

function snapshotDaPreferencia(): boolean {
  if (preferenciaEmMemoria === null) preferenciaEmMemoria = lerPreferencia();
  return preferenciaEmMemoria;
}

type ContextoDeAudio = AudioContext;

function tocarAviso(contexto: ContextoDeAudio) {
  const agora = contexto.currentTime;
  // Duas notas curtas, em sequência: audível sem ser estridente.
  const notas: Array<[number, number]> = [
    [880, 0],
    [1174.66, 0.16],
  ];
  for (const [frequencia, atraso] of notas) {
    const oscilador = contexto.createOscillator();
    const ganho = contexto.createGain();
    oscilador.type = "sine";
    oscilador.frequency.value = frequencia;
    const inicio = agora + atraso;
    ganho.gain.setValueAtTime(0.0001, inicio);
    ganho.gain.exponentialRampToValueAtTime(0.25, inicio + 0.02);
    ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.28);
    oscilador.connect(ganho).connect(contexto.destination);
    oscilador.start(inicio);
    oscilador.stop(inicio + 0.3);
  }
}

export default function AlertaSonoroDeMensagem() {
  const ligado = useSyncExternalStore(
    assinarPreferencia,
    snapshotDaPreferencia,
    () => true,
  );
  const ligadoRef = useRef(ligado);
  useEffect(() => {
    ligadoRef.current = ligado;
  }, [ligado]);
  const contextoRef = useRef<ContextoDeAudio | null>(null);
  const referenciaRef = useRef<{ clinicaId: number | null; ultimoId: number } | null>(
    null,
  );

  const garantirContexto = useCallback((): ContextoDeAudio | null => {
    if (contextoRef.current) return contextoRef.current;
    try {
      const Construtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Construtor) return null;
      contextoRef.current = new Construtor();
      return contextoRef.current;
    } catch {
      return null;
    }
  }, []);

  const tocar = useCallback(() => {
    const contexto = garantirContexto();
    if (!contexto) return;
    const executar = () => {
      try {
        tocarAviso(contexto);
      } catch {
        // Sem som é melhor que erro na tela.
      }
    };
    if (contexto.state === "suspended") {
      contexto.resume().then(executar, () => {});
    } else {
      executar();
    }
  }, [garantirContexto]);

  // Preferência salva + preparo do áudio no primeiro gesto da pessoa.
  useEffect(() => {
    const desbloquear = () => {
      const contexto = garantirContexto();
      if (contexto && contexto.state === "suspended") {
        contexto.resume().catch(() => {});
      }
    };
    window.addEventListener("pointerdown", desbloquear, { once: true });
    window.addEventListener("keydown", desbloquear, { once: true });
    return () => {
      window.removeEventListener("pointerdown", desbloquear);
      window.removeEventListener("keydown", desbloquear);
    };
  }, [garantirContexto]);

  // Vigia de mensagens novas.
  useEffect(() => {
    let ativo = true;

    const verificar = async () => {
      try {
        const resposta = await fetch("/api/crc/novas-mensagens", {
          cache: "no-store",
        });
        if (!resposta.ok) return;
        const dados = (await resposta.json()) as {
          ok?: boolean;
          clinicaId?: number | null;
          ultimoId?: number;
        };
        if (!ativo || !dados.ok) return;

        const clinicaId = dados.clinicaId ?? null;
        const ultimoId = Number(dados.ultimoId ?? 0);
        const anterior = referenciaRef.current;

        // Primeira leitura, ou trocou de clínica: só marca o ponto de partida.
        if (!anterior || anterior.clinicaId !== clinicaId) {
          referenciaRef.current = { clinicaId, ultimoId };
          return;
        }

        if (ultimoId > anterior.ultimoId) {
          referenciaRef.current = { clinicaId, ultimoId };
          if (ligadoRef.current) tocar();
        }
      } catch {
        // Rede instável: tenta de novo no próximo ciclo.
      }
    };

    void verificar();
    const intervalo = setInterval(verificar, INTERVALO_MS);
    return () => {
      ativo = false;
      clearInterval(intervalo);
    };
  }, [tocar]);

  const alternar = () => {
    const novo = !ligadoRef.current;
    ligadoRef.current = novo;
    gravarPreferencia(novo);
    // Ligar já toca uma vez: a pessoa confirma que está ouvindo e, de quebra,
    // o clique libera o áudio do navegador.
    if (novo) tocar();
  };

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={ligado}
      title={
        ligado
          ? "Som de mensagem nova ligado. Clique para desligar."
          : "Som de mensagem nova desligado. Clique para ligar."
      }
      className="fixed bottom-4 right-4 z-30 flex h-10 items-center gap-2 rounded-full border border-black/10 bg-herval-branco px-3 text-xs font-bold text-black/70 shadow-card transition hover:text-herval-preto focus:outline-none focus-visible:ring-2 focus-visible:ring-black/30"
    >
      {ligado ? (
        <Bell className="h-4 w-4" aria-hidden />
      ) : (
        <BellOff className="h-4 w-4" aria-hidden />
      )}
      <span>{ligado ? "Som ligado" : "Som desligado"}</span>
    </button>
  );
}
