/**
 * Lê uma consulta inteira em páginas de mil linhas.
 *
 * O Supabase devolve no máximo mil linhas por pedido, e as telas de números
 * usavam `.limit(1000)` como se fosse o total: com a base crescendo uns 15 a 20
 * leads por dia, em cerca de cinco semanas Visão Geral, Relatórios e Funil
 * passariam a contar só os mil mais recentes, e Este mês, 30 dias e Mês passado
 * mudariam sem aviso. Aqui o teto é bem maior e, se um dia for atingido, quem
 * chama recebe `cortado: true` para dizer isso na tela.
 *
 * A consulta precisa ter ordem estável (inclua `id` no `order`), senão uma linha
 * pode aparecer em duas páginas e outra em nenhuma.
 */
type Resposta<T> = PromiseLike<{
  data: T[] | null;
  error: { message: string } | null;
}>;

export async function lerEmPaginas<T>(
  pagina: (de: number, ate: number) => Resposta<T>,
  { tamanho = 1000, teto = 50000 }: { tamanho?: number; teto?: number } = {},
): Promise<{
  data: T[] | null;
  error: { message: string } | null;
  cortado: boolean;
}> {
  const linhas: T[] = [];

  for (let inicio = 0; inicio < teto; inicio += tamanho) {
    const { data, error } = await pagina(inicio, inicio + tamanho - 1);
    if (error) return { data: null, error, cortado: false };

    const lote = data ?? [];
    linhas.push(...lote);
    if (lote.length < tamanho) return { data: linhas, error: null, cortado: false };
  }

  return { data: linhas, error: null, cortado: true };
}
