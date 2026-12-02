/**
 * Retorno imediato ao clicar em qualquer item do menu ou da lista.
 *
 * As telas do painel leem o banco no servidor, e sem isto o clique parecia não
 * fazer nada até a leitura terminar. Este esqueleto aparece na hora, dentro da
 * moldura do painel (menu e topo continuam no lugar), e é trocado pela tela
 * assim que ela fica pronta.
 */
export default function Carregando() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-5 p-2"
    >
      <div className="flex items-center gap-3 text-sm font-bold text-black/55">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-black/15 border-t-herval-verde" />
        Carregando…
      </div>
      <div className="h-8 w-56 animate-pulse rounded-controle bg-black/[0.07]" />
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-16 animate-pulse rounded-card bg-black/[0.05]"
          />
        ))}
      </div>
    </div>
  );
}
