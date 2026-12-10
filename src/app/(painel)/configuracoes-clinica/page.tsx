import { redirect } from "next/navigation";
import Cabecalho from "@/components/Cabecalho";
import {
  carregarAutorizacao,
  ehColaboradorCrc,
  operacaoAtivaDoUsuario,
} from "@/lib/autorizacao";
import { carregarConfiguracoesDaClinica } from "@/lib/dados/configuracoesClinica";

/**
 * "Configurações da clínica", só para `colaborador_crc`, em modo só leitura.
 *
 * Não existe para `cliente_admin`/`cliente_operacional` nem para
 * `herval_admin` (que já tem a própria tela, em Clientes) — é exclusiva
 * desta rota, e só mostra o que a RLS já libera para o CRC (ver o comentário
 * em `src/lib/dados/configuracoesClinica.ts`).
 */
export default async function PaginaConfiguracoesClinica() {
  const autorizacao = await carregarAutorizacao();
  if (!autorizacao) redirect("/login");
  if (!ehColaboradorCrc(autorizacao)) redirect("/visao-geral");

  const clinicaId = operacaoAtivaDoUsuario(autorizacao);

  if (clinicaId === null) {
    return (
      <div className="space-y-6">
        <Cabecalho
          titulo="Configurações da clínica"
          descricao="Escolha uma clínica no cabeçalho para ver os dados dela."
        />
      </div>
    );
  }

  const { clinica, unidades, falha } =
    await carregarConfiguracoesDaClinica(clinicaId);

  const campos: { rotulo: string; valor: string | null }[] = clinica
    ? [
        { rotulo: "Nome", valor: clinica.nomeExibicao ?? clinica.nome },
        { rotulo: "Responsável principal", valor: clinica.responsavelPrincipal },
        { rotulo: "Área de atuação", valor: clinica.areaAtuacao },
        { rotulo: "WhatsApp", valor: clinica.whatsapp },
        { rotulo: "E-mail", valor: clinica.email },
        { rotulo: "Instagram", valor: clinica.instagram },
        {
          rotulo: "Cidade/Estado",
          valor: [clinica.cidade, clinica.estado].filter(Boolean).join(" - ") || null,
        },
        { rotulo: "Endereço", valor: clinica.endereco },
        { rotulo: "Horário de funcionamento", valor: clinica.horarioFuncionamento },
        { rotulo: "Descrição", valor: clinica.descricao },
        { rotulo: "Status", valor: clinica.ativa ? "Ativa" : "Inativa" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <Cabecalho
        titulo="Configurações da clínica"
        descricao="Dados cadastrados da clínica selecionada. Só leitura — alterações são feitas pela Herval."
      />

      {falha ? (
        <div className="rounded-card border border-herval-vermelho/30 bg-herval-vermelho/5 px-5 py-6">
          <p className="text-sm font-medium text-black/60">{falha}</p>
        </div>
      ) : !clinica ? (
        <div className="rounded-card border border-black/10 bg-herval-branco px-5 py-6 shadow-card">
          <p className="text-sm font-medium text-black/55">
            Nenhum dado encontrado para esta clínica.
          </p>
        </div>
      ) : (
        <>
          <section className="rounded-card border border-black/10 bg-herval-branco p-5 shadow-card">
            <h2 className="text-sm font-bold text-herval-preto">
              Dados da operação
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              {campos.map(({ rotulo, valor }) => (
                <div key={rotulo}>
                  <dt className="text-xs font-medium text-black/45">{rotulo}</dt>
                  <dd className="mt-0.5 text-sm font-medium text-herval-preto">
                    {valor || "Não cadastrado"}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-card border border-black/10 bg-herval-branco p-5 shadow-card">
            <h2 className="text-sm font-bold text-herval-preto">Unidades</h2>
            {unidades.length === 0 ? (
              <p className="mt-3 text-sm font-medium text-black/55">
                Nenhuma unidade cadastrada.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {unidades.map((unidade) => (
                  <li
                    key={unidade.id}
                    className="rounded-controle border border-black/10 px-4 py-3"
                  >
                    <p className="text-sm font-bold text-herval-preto">
                      {unidade.nome}
                      {!unidade.ativa && (
                        <span className="ml-2 text-xs font-medium text-black/40">
                          (inativa)
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-black/55">
                      {[unidade.endereco, unidade.cidade].filter(Boolean).join(" - ") ||
                        "Endereço não cadastrado"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
