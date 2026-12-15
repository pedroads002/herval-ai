import {
  ehHervalAdmin,
  type Autorizacao,
} from "@/lib/autorizacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";

/**
 * Esta pessoa pode falar pela conversa deste lead?
 *
 * Uma leitura com o cliente da SESSÃO — nunca privilegiado, nunca
 * `service_role`. A operação sai de `leads.clinica_id`, que é dado do
 * servidor; do navegador participa somente o `leadId`, e só como filtro.
 *
 * Mesma forma e mesma ordem da conferência da rota de mídia, de propósito: são
 * a mesma regra sobre a mesma coluna, e duas redações diferentes da mesma
 * regra divergem na primeira manutenção.
 */
export async function podeFalarPeloLead(
  autorizacao: Autorizacao,
  leadId: number,
): Promise<boolean> {
  const supabase = await criarClienteServidor();

  const { data: lead, error } = await supabase
    .from("leads")
    .select("clinica_id")
    .eq("id", leadId)
    .maybeSingle();

  // Erro de leitura e lead inexistente são negativa, não exceção: banco fora
  // do ar não libera envio pela operação de ninguém.
  if (error || !lead) return false;

  // Acesso global da Herval. `ehHervalAdmin` confere papel E autorização
  // ativa, então a função está correta mesmo isolada de quem a chama.
  if (ehHervalAdmin(autorizacao)) return true;

  const operacaoDoLead =
    typeof lead.clinica_id === "number" ? lead.clinica_id : null;

  // Lead sem operação é exclusivo da Herval, e a Herval já saiu acima.
  if (operacaoDoLead === null) return false;

  // Cliente só fala pela própria operação. O `null` aqui não deveria acontecer
  // (o CHECK do banco e o `carregarAutorizacao` já garantem que cliente tem
  // operação), e é justamente por isso que ele é recusado em vez de ignorado.
  if (autorizacao.operacaoId === null) return false;

  return autorizacao.operacaoId === operacaoDoLead;
}
