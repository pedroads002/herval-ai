/**
 * Clientes de teste que o painel não mostra.
 *
 * As clínicas 18 ("Cliente Teste 02") e 28 ("Dra. Teste 03") foram criadas
 * para testar o cadastro e o convite, e continuam no banco de propósito: a
 * decisão de 26/11/2026 foi tirá-las das telas, não apagá-las. Por isso o
 * filtro mora nas leituras do painel, e não numa coluna ou numa exclusão.
 *
 * O que sai junto com elas: as unidades delas, os profissionais que só atendem
 * nessas unidades, templates, estratégia e equipe. Para voltar a mostrar um
 * cliente, basta tirar o id desta lista.
 */
export const CLIENTES_DE_TESTE: readonly number[] = [18, 28];

/** Valor para `.not(coluna, "in", ...)` do supabase-js: "(18,28)". */
export const LISTA_DE_CLIENTES_DE_TESTE = `(${CLIENTES_DE_TESTE.join(",")})`;

export function ehClienteDeTeste(id: number | null | undefined): boolean {
  return id != null && CLIENTES_DE_TESTE.includes(id);
}
