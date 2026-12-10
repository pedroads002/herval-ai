/**
 * Os `colaborador_crc` (equipe interna da Herval Marketing) e as clínicas às
 * quais cada um está vinculado hoje.
 *
 * Lê pela chave `service_role`, pelo mesmo motivo de `carregarEquipe`: a
 * política de `autorizacoes`/`profiles` só deixa cada um ler a própria
 * linha, e é exatamente a lista de todo mundo que falta aqui. A tranca de
 * quem pode chamar isto é a página (`exigirHervalAdmin`), não este arquivo.
 *
 * Roda apenas no servidor.
 */
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { PAPEIS } from "@/lib/autorizacao";

export type VinculoDoColaborador = {
  clinicaId: number;
  clinicaNome: string;
  status: "ativo" | "revogado";
  criadoEm: string;
  revogadoEm: string | null;
};

export type Colaborador = {
  usuarioId: string;
  nome: string;
  email: string;
  ativo: boolean;
  criadoEm: string;
  vinculos: VinculoDoColaborador[];
};

export type ClinicaParaVincular = {
  id: number;
  nome: string;
};

export type DadosDosColaboradores = {
  colaboradores: Colaborador[];
  clinicas: ClinicaParaVincular[];
  falha: string | null;
};

const SEM_DADOS: DadosDosColaboradores = {
  colaboradores: [],
  clinicas: [],
  falha: null,
};

export async function carregarColaboradores(): Promise<DadosDosColaboradores> {
  if (!supabaseConfigurado()) {
    return {
      ...SEM_DADOS,
      falha: "O Supabase não está configurado neste ambiente.",
    };
  }

  const admin = criarClienteAdmin();
  if (!admin) {
    return {
      ...SEM_DADOS,
      falha:
        "Listagem de colaboradores não está configurada neste ambiente (falta SUPABASE_SERVICE_ROLE_KEY).",
    };
  }

  // Mostra ativos e desativados — "desativado" é um estado da tela, não um
  // motivo para desaparecer da lista (ao contrário de `carregarEquipe`, cuja
  // tela nunca precisou reativar ninguém).
  const { data: linhas, error } = await admin
    .from("autorizacoes")
    .select("usuario_id, ativo, criado_em")
    .eq("papel", PAPEIS.COLABORADOR_CRC)
    .order("criado_em", { ascending: true });

  if (error) {
    return {
      ...SEM_DADOS,
      falha: `Não deu para ler os colaboradores: ${error.message}`,
    };
  }

  const { data: clinicas, error: erroDasClinicas } = await admin
    .from("clinicas")
    .select("id, nome")
    .eq("ativa", true)
    .order("nome", { ascending: true });

  if (erroDasClinicas) {
    return {
      ...SEM_DADOS,
      falha: `Não deu para ler as clínicas: ${erroDasClinicas.message}`,
    };
  }

  const clinicasParaVincular: ClinicaParaVincular[] = (clinicas ?? []).map(
    (c) => ({ id: c.id as number, nome: (c.nome as string) ?? "" }),
  );

  if ((linhas ?? []).length === 0) {
    return { colaboradores: [], clinicas: clinicasParaVincular, falha: null };
  }

  const ids = (linhas ?? []).map((linha) => linha.usuario_id as string);

  const [{ data: perfis, error: erroDosPerfis }, { data: vinculos, error: erroDosVinculos }] =
    await Promise.all([
      admin.from("profiles").select("id, nome, sobrenome, email").in("id", ids),
      admin
        .from("colaborador_clinicas")
        .select("usuario_id, clinica_id, status, criado_em, revogado_em, clinicas(nome)")
        .in("usuario_id", ids),
    ]);

  if (erroDosPerfis) {
    return {
      ...SEM_DADOS,
      falha: `Não deu para ler os colaboradores: ${erroDosPerfis.message}`,
    };
  }

  if (erroDosVinculos) {
    return {
      ...SEM_DADOS,
      falha: `Não deu para ler os colaboradores: ${erroDosVinculos.message}`,
    };
  }

  const perfilPorId = new Map(
    (perfis ?? []).map((perfil) => [perfil.id as string, perfil]),
  );

  const vinculosPorUsuario = new Map<string, VinculoDoColaborador[]>();
  for (const linha of vinculos ?? []) {
    const clinica = Array.isArray(linha.clinicas) ? linha.clinicas[0] : linha.clinicas;
    const vinculo: VinculoDoColaborador = {
      clinicaId: linha.clinica_id as number,
      clinicaNome: (clinica?.nome as string) ?? "",
      status: linha.status as "ativo" | "revogado",
      criadoEm: linha.criado_em as string,
      revogadoEm: (linha.revogado_em as string) ?? null,
    };
    const lista = vinculosPorUsuario.get(linha.usuario_id as string) ?? [];
    lista.push(vinculo);
    vinculosPorUsuario.set(linha.usuario_id as string, lista);
  }

  const colaboradores: Colaborador[] = (linhas ?? []).map((linha) => {
    const usuarioId = linha.usuario_id as string;
    const perfil = perfilPorId.get(usuarioId);
    const nome = [perfil?.nome, perfil?.sobrenome].filter(Boolean).join(" ").trim();

    return {
      usuarioId,
      nome: nome || perfil?.email || "Sem nome",
      email: perfil?.email ?? "",
      ativo: Boolean(linha.ativo),
      criadoEm: linha.criado_em as string,
      vinculos: (vinculosPorUsuario.get(usuarioId) ?? []).sort((a, b) =>
        a.clinicaNome.localeCompare(b.clinicaNome),
      ),
    };
  });

  return { colaboradores, clinicas: clinicasParaVincular, falha: null };
}
