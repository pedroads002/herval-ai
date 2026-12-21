"use server";

/**
 * As gravações da Agenda.
 *
 *   marcarConsulta          marca, ou remarca, a consulta de um lead.
 *   definirDesfechoDaConsulta  compareceu, faltou, cancelou.
 *   remarcarConsulta        troca só o dia e/ou o horário (chat e Agenda).
 *   cancelarConsulta        cancela e devolve o lead para Reagendamento.
 *
 * Grava em `agendamentos`, e move o lead de etapa quando o desfecho manda: quem
 * comparece vai para "Comparecimento", quem falta cai em "Reagendamento".
 *
 * A sessão vem de `acoes/etapaDoLead.ts`, compartilhada com o Funil. Já a
 * mudança de etapa em si passa por `moverEtapaPelaAgenda`, não por
 * `moverEtapaDoLead` direto: aqui o movimento é sempre automático,
 * consequência de marcar ou remarcar uma consulta, e por isso tem a trava que
 * o Funil (mover à mão) não tem — uma vez em "Comparecimento", "Venda Ganha"
 * ou "Venda Perdida", nada daqui tira o lead de lá sozinho.
 */

import { revalidatePath } from "next/cache";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { statusPossiveis, type StatusDaConsulta } from "@/lib/dados/agenda";
import { exigirSessao, moverEtapaPelaAgenda } from "@/lib/acoes/etapaDoLead";
import { registrarAtividadeDoColaborador } from "@/lib/acoes/auditoriaColaborador";
import {
  conferirDiaEHora,
  lerConsulta,
  numeroDoCampo,
  textoDoCampo,
  type ConsultaGravavel,
} from "@/lib/acoes/consultaDoFormulario";
import { carregarAutorizacao, ehHervalAdmin } from "@/lib/autorizacao";
import { conferirExpediente } from "@/lib/acoes/expedienteDaConsulta";
import { conferirRegraDaAgenda } from "@/lib/acoes/regraDaAgenda";
import {
  ETAPA_AGENDADO,
  ETAPA_COMPARECEU,
  ETAPA_REMARCAR,
  type EtapaFunil,
} from "@/data/leads";
import type { ResultadoDoCadastro } from "@/lib/acoes/resultadoDoCadastro";

type ClienteDoServidor = Awaited<ReturnType<typeof criarClienteServidor>>;

function recusar(mensagem: string): ResultadoDoCadastro {
  return { ok: false, mensagem, envio: Date.now() };
}

function aceitar(mensagem: string): ResultadoDoCadastro {
  return { ok: true, mensagem, envio: Date.now() };
}

/**
 * As conferências que só o banco sabe responder: o lugar é do cliente do lead, e
 * a pessoa escolhida atende ali e realiza aquilo.
 *
 * A tela já só oferece combinações válidas, e é justamente por isso que isto
 * existe: se algum dia ela oferecer errado, a recusa aqui é o que impede a
 * consulta de ir para uma unidade onde o profissional não trabalha.
 */
async function conferirCombinacao(
  supabase: ClienteDoServidor,
  dados: ConsultaGravavel,
): Promise<string | null> {
  const { data: lead, error: erroDoLead } = await supabase
    .from("leads")
    .select("id, clinica_id, etapa")
    .eq("id", dados.lead_id)
    .maybeSingle();

  if (erroDoLead) return `Não deu para ler o lead: ${erroDoLead.message}`;
  if (!lead) return "Esse lead não existe mais.";

  const { data: unidade, error: erroDaUnidade } = await supabase
    .from("unidades")
    .select("id, clinica_id, nome")
    .eq("id", dados.unidade_id)
    .maybeSingle();

  if (erroDaUnidade)
    return `Não deu para ler a unidade: ${erroDaUnidade.message}`;
  if (!unidade) return "Essa unidade não existe mais.";

  if (dados.modalidade === "Online") {
    const { data: clinica } = await supabase
      .from("clinicas")
      .select("tipo_avaliacao")
      .eq("id", unidade.clinica_id)
      .maybeSingle();
    if (
      clinica?.tipo_avaliacao !== "Online" &&
      clinica?.tipo_avaliacao !== "Ambas"
    ) {
      return "Esta clínica não atende consulta online. Marque como presencial.";
    }
  }

  if (lead.clinica_id !== null && unidade.clinica_id !== lead.clinica_id) {
    return "Essa unidade é de outro cliente. O paciente precisa ser atendido em uma unidade do cliente dele.";
  }

  if (dados.profissional_id !== null) {
    const { data: vinculo, error: erroDoVinculo } = await supabase
      .from("profissional_unidades")
      .select("profissional_id, dias_semana, hora_inicio, hora_fim")
      .eq("profissional_id", dados.profissional_id)
      .eq("unidade_id", dados.unidade_id)
      .maybeSingle();

    if (erroDoVinculo) {
      return `Não deu para conferir quem atende na unidade: ${erroDoVinculo.message}`;
    }
    if (!vinculo) {
      return `Essa pessoa não atende em ${unidade.nome}. Escolha outra unidade ou outro profissional.`;
    }

    const foraDoExpediente = conferirExpediente(vinculo, dados, unidade.nome);
    if (foraDoExpediente !== null) return foraDoExpediente;

    if (dados.especialidade_id !== null) {
      const { data: realiza, error: erroDoProcedimento } = await supabase
        .from("profissional_especialidades")
        .select("profissional_id")
        .eq("profissional_id", dados.profissional_id)
        .eq("especialidade_id", dados.especialidade_id)
        .maybeSingle();

      if (erroDoProcedimento) {
        return `Não deu para conferir quem realiza o procedimento: ${erroDoProcedimento.message}`;
      }
      if (!realiza) {
        return "Essa pessoa não realiza esse procedimento. Escolha outro profissional.";
      }
    }
  }

  return null;
}

/**
 * Corrige o nome do lead antes de marcar a consulta, quando o formulário trouxe
 * um nome diferente do que já está gravado.
 *
 * O WhatsApp só dá o nome de exibição da pessoa ("Lu", apelido, etc.), e é
 * comum precisar corrigir para o nome completo bem na hora de marcar — é
 * justamente aí, com a pessoa ao telefone ou no chat, que o CRC descobre o
 * nome certo. Devolve o motivo da recusa, em português, ou nulo quando não
 * havia nome novo ou ele já era igual ao gravado.
 */
async function renomearLeadSeMudou(
  supabase: ClienteDoServidor,
  leadId: number,
  nomeNovo: string | null,
): Promise<string | null> {
  if (nomeNovo === null) return null;

  const { data: leadAtual, error: erroDaLeitura } = await supabase
    .from("leads")
    .select("nome")
    .eq("id", leadId)
    .maybeSingle();

  if (erroDaLeitura) {
    return `Não deu para conferir o nome do lead: ${erroDaLeitura.message}`;
  }
  if (!leadAtual || leadAtual.nome === nomeNovo) return null;

  const { error: erroAoGravar } = await supabase
    .from("leads")
    .update({ nome: nomeNovo })
    .eq("id", leadId);

  if (erroAoGravar) {
    return `Não deu para atualizar o nome do lead: ${erroAoGravar.message}`;
  }

  return null;
}

/**
 * O horário já está ocupado por outra consulta da mesma pessoa.
 *
 * Só olha consulta em aberto: faltou, compareceu e cancelou é passado, e passado
 * não ocupa horário. E compara a hora exata, não a duração do procedimento — uma
 * consulta de 40 minutos às 14:00 não impede outra às 14:20 por enquanto.
 *
 * Sem profissional, ou sem hora, não há choque possível: a consulta ainda não
 * ocupa a agenda de ninguém, ela aparece em "Aguardando horário".
 */
async function conferirChoqueDeHorario(
  supabase: ClienteDoServidor,
  dados: ConsultaGravavel,
  idQueVaiSerRemarcada: number | null,
): Promise<string | null> {
  if (dados.profissional_id === null || dados.hora_consulta === null) {
    return null;
  }

  let busca = supabase
    .from("agendamentos")
    .select("id")
    .eq("profissional_id", dados.profissional_id)
    .eq("data_consulta", dados.data_consulta)
    .eq("hora_consulta", dados.hora_consulta)
    .eq("status", "Agendada");

  // A consulta que vai ser remarcada não choca com ela mesma.
  if (idQueVaiSerRemarcada !== null) {
    busca = busca.neq("id", idQueVaiSerRemarcada);
  }

  const { data: choque, error } = await busca.limit(1).maybeSingle();

  if (error) {
    return `Não deu para conferir se o horário está livre: ${error.message}`;
  }
  if (choque) {
    return "Esse profissional já tem consulta marcada nesse dia e hora. Escolha outro horário ou outro profissional.";
  }

  return null;
}

/**
 * Marca a consulta de um lead — ou remarca, se ele já tem uma em aberto.
 *
 * Remarcar atualiza a consulta aberta em vez de criar outra: o banco aceitaria
 * as duas, e duas consultas abertas para o mesmo lead é o tipo de coisa que
 * ninguém vê na grade e todo mundo descobre no dia. Consulta já encerrada
 * (compareceu, faltou, cancelou) não é tocada: ela é histórico.
 */
export async function marcarConsulta(
  _anterior: ResultadoDoCadastro,
  formData: FormData,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirSessao();
  if ("erro" in sessao) return recusar(sessao.erro);

  const dados = lerConsulta(formData);
  if ("erro" in dados) return recusar(dados.erro);

  /*
    Quem fechou o agendamento (IA ou CRC) é decidido aqui, no servidor, e não
    pelo que a tela mandar:
      · acesso de cliente grava CRC (a equipe do cliente é a CRC) e nunca vê a
        escolha;
      · acesso ADM (equipe Herval) conta como IA, e na tela de chat do
        Atendimento escolhe IA ou CRC, obrigatório. Sem escolha, não salva.
    Nunca fica vazio por omissão: o banco também recusa gravação do painel sem
    isso.
  */
  const autorizacao = await carregarAutorizacao();
  const ehAdmin = ehHervalAdmin(autorizacao);
  const escolhido = textoDoCampo(formData, "fechado_por");
  const escolhaDoAdmin =
    ehAdmin && (escolhido === "IA" || escolhido === "CRC") ? escolhido : null;
  if (
    ehAdmin &&
    escolhaDoAdmin === null &&
    textoDoCampo(formData, "tela") === "atendimento"
  ) {
    return recusar("Escolha quem fechou o agendamento: IA ou CRC.");
  }
  const fechadoPor: "IA" | "CRC" = ehAdmin ? (escolhaDoAdmin ?? "IA") : "CRC";

  const impedimento = await conferirCombinacao(sessao.supabase, dados);
  if (impedimento !== null) return recusar(impedimento);

  // Régua única da clínica (dias, expediente, almoço, dia fechado no Google):
  // a mesma que a Helô e o detector usam. Vem antes de qualquer gravação.
  const foraDaRegra = await conferirRegraDaAgenda(sessao.supabase, dados);
  if (foraDaRegra !== null) return recusar(foraDaRegra);

  const erroAoRenomear = await renomearLeadSeMudou(
    sessao.supabase,
    dados.lead_id,
    textoDoCampo(formData, "nome_lead"),
  );
  if (erroAoRenomear !== null) return recusar(erroAoRenomear);

  const { data: aberta, error: erroDaBusca } = await sessao.supabase
    .from("agendamentos")
    .select("id, fechado_por")
    .eq("lead_id", dados.lead_id)
    .eq("status", "Agendada")
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (erroDaBusca) {
    return recusar(
      `Não deu para conferir a consulta atual: ${erroDaBusca.message}`,
    );
  }

  const ocupado = await conferirChoqueDeHorario(
    sessao.supabase,
    dados,
    aberta?.id ?? null,
  );
  if (ocupado !== null) return recusar(ocupado);

  // Remarcar não troca quem fechou: a autoria é de quem marcou. Só preenche
  // quando estava "não informado" e o ADM escolheu de propósito.
  const completaAutoria =
    aberta && aberta.fechado_por === null && escolhaDoAdmin !== null
      ? { fechado_por: escolhaDoAdmin }
      : {};

  // Remarcar sem marcar a caixa não "despaga" a consulta: só marcar muda o campo.
  const { pago, ...semPago } = dados;
  const { error } = aberta
    ? await sessao.supabase
        .from("agendamentos")
        .update({ ...semPago, ...(pago ? { pago } : {}), ...completaAutoria })
        .eq("id", aberta.id)
    : await sessao.supabase
        .from("agendamentos")
        .insert({ ...dados, fechado_por: fechadoPor });

  if (error) {
    // O índice único do banco é a última barreira: ela pega o caso em que duas
    // pessoas marcam o mesmo horário no mesmo instante, e a conferência de cima
    // ainda tinha visto o horário livre nas duas.
    if (error.code === "23505") {
      return recusar(
        "Esse profissional acabou de receber consulta nesse mesmo dia e hora. Atualize a tela e escolha outro horário.",
      );
    }
    return recusar(`Não deu para marcar: ${error.message}`);
  }

  const aviso = await moverEtapaPelaAgenda(
    sessao,
    dados.lead_id,
    ETAPA_AGENDADO,
    autorizacao,
  );

  // Só para a auditoria do colaborador_crc — ver `auditoriaColaborador.ts`.
  const { data: leadDaConsulta } = await sessao.supabase
    .from("leads")
    .select("clinica_id")
    .eq("id", dados.lead_id)
    .maybeSingle();
  await registrarAtividadeDoColaborador({
    autorizacao,
    clinicaId: leadDaConsulta?.clinica_id ?? null,
    tipoAcao: aberta ? "consulta_remarcada" : "consulta_marcada",
    tabelaAfetada: "agendamentos",
    registroId: String(aberta?.id ?? dados.lead_id),
    detalhe: { leadId: dados.lead_id, fechadoPor },
  });

  revalidar();
  return aceitar(
    [aberta ? "Consulta remarcada." : "Consulta marcada.", aviso]
      .filter(Boolean)
      .join(" "),
  );
}

/**
 * Marca o desfecho da consulta. O lead se move de etapa sozinho conforme a
 * regra, que é a mesma de sempre: compareceu avança, faltou volta para
 * remarcação. Cancelada não move ninguém — cancelar não diz o que aconteceu com
 * o paciente, e adivinhar aqui tiraria o lead da mão de quem cancelou.
 */
export async function definirDesfechoDaConsulta(
  _anterior: ResultadoDoCadastro,
  formData: FormData,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirSessao();
  if ("erro" in sessao) return recusar(sessao.erro);

  const id = numeroDoCampo(formData, "id");
  const status = String(formData.get("status") ?? "");

  if (id === null) return recusar("Não deu para saber qual consulta mudar.");
  if (!(statusPossiveis as string[]).includes(status)) {
    return recusar("Esse desfecho não existe.");
  }

  const desfecho = status as StatusDaConsulta;

  const { data: consulta, error: erroDaLeitura } = await sessao.supabase
    .from("agendamentos")
    .select("id, lead_id")
    .eq("id", id)
    .maybeSingle();

  if (erroDaLeitura) {
    return recusar(`Não deu para ler a consulta: ${erroDaLeitura.message}`);
  }
  if (!consulta) return recusar("Essa consulta não existe mais.");

  const { error } = await sessao.supabase
    .from("agendamentos")
    .update({ status: desfecho })
    .eq("id", id);

  if (error) return recusar(`Não deu para gravar o desfecho: ${error.message}`);

  // Só para a auditoria do colaborador_crc — ver `auditoriaColaborador.ts`.
  const autorizacao = await carregarAutorizacao();

  const destino = etapaDoDesfecho(desfecho);
  const aviso =
    destino === null
      ? null
      : await moverEtapaPelaAgenda(
          sessao,
          consulta.lead_id,
          destino,
          autorizacao,
        );

  const { data: leadDaConsulta } = await sessao.supabase
    .from("leads")
    .select("clinica_id")
    .eq("id", consulta.lead_id)
    .maybeSingle();
  await registrarAtividadeDoColaborador({
    autorizacao,
    clinicaId: leadDaConsulta?.clinica_id ?? null,
    tipoAcao: "consulta_desfecho",
    tabelaAfetada: "agendamentos",
    registroId: String(consulta.id),
    detalhe: { leadId: consulta.lead_id, status: desfecho },
  });

  revalidar();
  return aceitar(
    [`Marcado como "${desfecho}".`, aviso].filter(Boolean).join(" "),
  );
}

type ConsultaAberta = {
  id: number;
  lead_id: number;
  unidade_id: number;
  profissional_id: number | null;
  especialidade_id: number | null;
  data_consulta: string;
  hora_consulta: string | null;
};

/** Lê a consulta e confirma que ainda está em aberto (status "Agendada"). */
async function lerConsultaAberta(
  supabase: ClienteDoServidor,
  id: number,
): Promise<{ erro: string } | ConsultaAberta> {
  const { data, error } = await supabase
    .from("agendamentos")
    .select(
      "id, lead_id, unidade_id, profissional_id, especialidade_id, data_consulta, hora_consulta, status",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) return { erro: `Não deu para ler a consulta: ${error.message}` };
  if (!data) {
    return { erro: "Essa consulta não existe mais, ou não é da sua clínica." };
  }
  if (data.status !== "Agendada") {
    return {
      erro: `Essa consulta já está como "${data.status}". Só dá para mudar consulta agendada.`,
    };
  }
  return data;
}

/**
 * Troca só o dia e/ou o horário de uma consulta agendada, sem refazer o
 * formulário inteiro: unidade, profissional e procedimento ficam como estão.
 * Serve ao chat do Atendimento e à Agenda.
 *
 * Passa pelas mesmas conferências de `marcarConsulta` (expediente do
 * profissional, régua da clínica, choque de horário). A mudança é registrada
 * pelo banco como remarcação de origem "CRC", e é essa linha que o workflow
 * "Sincronizar remarcação do painel" usa para atualizar o Google Agenda e avisar
 * o lead.
 */
export async function remarcarConsulta(
  consultaId: number,
  dia: string,
  hora: string,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirSessao();
  if ("erro" in sessao) return recusar(sessao.erro);

  if (!Number.isInteger(consultaId) || consultaId <= 0) {
    return recusar("Não deu para saber qual consulta mudar.");
  }

  const novoDia = String(dia ?? "").trim();
  const novaHora = String(hora ?? "").trim() === "" ? null : String(hora).trim();
  const erroDeData = conferirDiaEHora(novoDia === "" ? null : novoDia, novaHora);
  if (erroDeData !== null) return recusar(erroDeData);

  const atual = await lerConsultaAberta(sessao.supabase, consultaId);
  if ("erro" in atual) return recusar(atual.erro);

  const dados: ConsultaGravavel = {
    lead_id: atual.lead_id,
    unidade_id: atual.unidade_id,
    profissional_id: atual.profissional_id,
    especialidade_id: atual.especialidade_id,
    data_consulta: novoDia,
    hora_consulta: novaHora,
    observacao: null,
    canal_fechamento: null,
    pago: false, // não é gravado aqui: só data e hora mudam na remarcação rápida
    modalidade: "Presencial", // idem: a remarcação rápida mantém a modalidade da consulta
  };

  const mesmoHorario =
    atual.data_consulta === dados.data_consulta &&
    (atual.hora_consulta ?? "").slice(0, 5) === (dados.hora_consulta ?? "");
  if (mesmoHorario) return recusar("Esse já é o dia e horário da consulta.");

  const impedimento = await conferirCombinacao(sessao.supabase, dados);
  if (impedimento !== null) return recusar(impedimento);

  const foraDaRegra = await conferirRegraDaAgenda(sessao.supabase, dados);
  if (foraDaRegra !== null) return recusar(foraDaRegra);

  const ocupado = await conferirChoqueDeHorario(
    sessao.supabase,
    dados,
    atual.id,
  );
  if (ocupado !== null) return recusar(ocupado);

  const { data: gravada, error } = await sessao.supabase
    .from("agendamentos")
    .update({
      data_consulta: dados.data_consulta,
      hora_consulta: dados.hora_consulta,
    })
    .eq("id", atual.id)
    .select("id");

  if (error) {
    if (error.code === "23505") {
      return recusar(
        "Esse profissional acabou de receber consulta nesse mesmo dia e hora. Atualize a tela e escolha outro horário.",
      );
    }
    return recusar(`Não deu para remarcar: ${error.message}`);
  }
  if (!gravada || gravada.length === 0) {
    return recusar("Essa consulta não existe mais, ou não é da sua clínica.");
  }

  const autorizacao = await carregarAutorizacao();
  const aviso = await moverEtapaPelaAgenda(
    sessao,
    atual.lead_id,
    ETAPA_AGENDADO,
    autorizacao,
  );

  const { data: lead } = await sessao.supabase
    .from("leads")
    .select("clinica_id")
    .eq("id", atual.lead_id)
    .maybeSingle();
  await registrarAtividadeDoColaborador({
    autorizacao,
    clinicaId: lead?.clinica_id ?? null,
    tipoAcao: "consulta_remarcada",
    tabelaAfetada: "agendamentos",
    registroId: String(atual.id),
    detalhe: {
      leadId: atual.lead_id,
      de: { dia: atual.data_consulta, hora: atual.hora_consulta },
      para: { dia: dados.data_consulta, hora: dados.hora_consulta },
    },
  });

  revalidar();
  return aceitar(["Consulta remarcada.", aviso].filter(Boolean).join(" "));
}

/**
 * Cancela a consulta ("excluir" no painel): ela vira "Cancelada", sai da grade
 * e dos lembretes, mas continua no histórico e na contagem de agendamentos
 * realizados. O lead volta para "Reagendamento", para a CRC marcar de novo — a
 * mesma etapa de quem falta. O evento do Google Agenda é removido pelo workflow
 * "Sincronizar cancelamento do painel".
 */
export async function cancelarConsulta(
  consultaId: number,
): Promise<ResultadoDoCadastro> {
  const sessao = await exigirSessao();
  if ("erro" in sessao) return recusar(sessao.erro);

  if (!Number.isInteger(consultaId) || consultaId <= 0) {
    return recusar("Não deu para saber qual consulta cancelar.");
  }

  const atual = await lerConsultaAberta(sessao.supabase, consultaId);
  if ("erro" in atual) return recusar(atual.erro);

  const { data: gravada, error } = await sessao.supabase
    .from("agendamentos")
    .update({ status: "Cancelada" })
    .eq("id", atual.id)
    .select("id");

  if (error) return recusar(`Não deu para cancelar: ${error.message}`);
  if (!gravada || gravada.length === 0) {
    return recusar("Essa consulta não existe mais, ou não é da sua clínica.");
  }

  const autorizacao = await carregarAutorizacao();
  const aviso = await moverEtapaPelaAgenda(
    sessao,
    atual.lead_id,
    ETAPA_REMARCAR,
    autorizacao,
  );

  const { data: lead } = await sessao.supabase
    .from("leads")
    .select("clinica_id")
    .eq("id", atual.lead_id)
    .maybeSingle();
  await registrarAtividadeDoColaborador({
    autorizacao,
    clinicaId: lead?.clinica_id ?? null,
    tipoAcao: "consulta_cancelada",
    tabelaAfetada: "agendamentos",
    registroId: String(atual.id),
    detalhe: {
      leadId: atual.lead_id,
      dia: atual.data_consulta,
      hora: atual.hora_consulta,
    },
  });

  revalidar();
  return aceitar(["Consulta cancelada.", aviso].filter(Boolean).join(" "));
}

/** Para onde o sistema move o lead quando a consulta muda de desfecho. */
function etapaDoDesfecho(status: StatusDaConsulta): EtapaFunil | null {
  if (status === "Compareceu") return ETAPA_COMPARECEU;
  if (status === "Faltou") return ETAPA_REMARCAR;
  if (status === "Agendada") return ETAPA_AGENDADO;
  return null;
}

function revalidar() {
  revalidatePath("/agenda");
  // A etapa do lead mudou, e ela é o que o Funil desenha.
  revalidatePath("/funil");
  // O Atendimento também marca consulta agora, e pode ter corrigido o nome.
  revalidatePath("/atendimento", "layout");
}
