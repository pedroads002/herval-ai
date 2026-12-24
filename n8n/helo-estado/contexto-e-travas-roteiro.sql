with ctx as (
  select
    l.id as lead_id, l.nome as lead_nome, l.telefone as lead_telefone,
    l.origem as lead_origem, l.etapa as lead_etapa,
    l.atendimento_ia as lead_atendimento_ia, l.criado_em as lead_criado_em,
    c.id as clinica_id, c.nome as clinica_nome, c.nome_exibicao as clinica_nome_exibicao, c.ativa as clinica_ativa,
    c.modo_atendimento, c.atendimento_delay_minutos, c.historia, c.diferenciais, c.parcelamento,
    c.formas_pagamento, c.convenios, c.classe_economica,
    c.faixa_etaria_de, c.faixa_etaria_ate,
    c.principais_dores, c.endereco, c.horario_funcionamento,
    c.objetivo_atendimento, c.prioridade_comercial,
    c.tem_avaliacao_inicial, c.tipo_avaliacao, c.avaliacao_gratuita,
    c.avaliacao_quando_cobrada, c.avaliacao_abate_procedimento, c.avaliacao_valor,
    c.helo_pode_informar_valor, c.politica_de_valores,
    c.tom_predominante, c.informacoes_a_evitar,
    case when (c.usa_roteiro_templates is true) then coalesce(c.observacoes_atendimento, '') || E'\n\n' ||
      (case when c.roteiro_para_no_horario is true then $r$AGENDA INDISPONÍVEL (esta regra vale MAIS que todo o resto): neste momento você NÃO consulta nem cria horários. O seu roteiro termina no template "MSG 04 Horário". Depois de enviá-lo, não ofereça horários, não chame a agenda, não envie o pitch e não fale em transferência nem em atendente: a equipe continua a conversa e você não precisa avisar o lead. Se a pessoa pedir para marcar antes disso, siga a sequência até o MSG 04 (pule só o que ela já respondeu).

$r$ else '' end) ||
      $r$ROTEIRO DO CRC. Nesta clínica você atende com o roteiro que o CRC já usa e que converte. Estas regras valem MAIS do que "Quando a pessoa aceita um horário" e "Sobre o valor" nas seções acima.

Ferramenta templates_agent: envia ao lead uma mensagem pronta da clínica (texto, áudio e imagem) pelo número do template. Você NÃO reescreve, NÃO resume e NÃO repete o que o template diz. Depois do envio, a ferramenta devolve "resumo_do_que_o_lead_recebeu": use só para saber o que ele já recebeu.

Templates desta clínica (número - nome: quando usar):
$r$ ||
      coalesce((select string_agg('- ' || t.id || ' - ' || t.nome || ': ' || coalesce(t.quando_usar, ''), E'\n' order by case when cat.chave = 'atendimento' then 0 else 1 end, t.id)
                  from templates t join template_categorias cat on cat.id = t.categoria_id
                 where t.clinica_id = c.id and t.no_chat is true and cat.chave in ('atendimento', 'modelo_utilitarios')
                   and coalesce(t.quando_usar, '') not like 'NÃO escolher%'), '(nenhum template cadastrado)') ||
      E'\n\nESTADO CALCULADO PELO SISTEMA (confie nele, vale mais que a sua impressão): ' ||
      coalesce((select 'já enviados ao lead: ' || string_agg(t.id || ' - ' || t.nome, ', ' order by t.id) from templates t
                 where t.clinica_id = c.id and exists (select 1 from mensagens m where m.lead_id = l.id and m.template_id = t.id)), 'nenhum template enviado ainda') ||
      '. Próximo da sequência (sugestão; pule se a conversa já cobriu): ' ||
      coalesce((select t.id || ' - ' || t.nome from templates t join template_categorias cat2 on cat2.id = t.categoria_id
                 where t.clinica_id = c.id and t.no_chat is true and cat2.chave = 'atendimento' and t.nome not ilike '%pitch%'
                   and not exists (select 1 from mensagens m where m.lead_id = l.id and m.template_id = t.id)
                 order by t.id limit 1), 'nenhum (só falta o pitch)') ||
      '. Pitch/sinal: ' ||
      case when not exists (select 1 from mensagens m join templates tp on tp.id = m.template_id where m.lead_id = l.id and tp.clinica_id = c.id and tp.nome ilike '%pitch%')
             then 'AINDA NÃO enviado. NÃO chame a agenda "criar".'
           when exists (select 1 from mensagens mi where mi.lead_id = l.id and mi.remetente_tipo = 'Lead' and mi.formato = 'imagem'
                          and mi.criado_em > (select max(m.criado_em) from mensagens m join templates tp on tp.id = m.template_id where m.lead_id = l.id and tp.clinica_id = c.id and tp.nome ilike '%pitch%'))
             then 'enviado, e o lead JÁ mandou uma imagem depois: confira o comprovante.'
           else 'enviado; aguardando o comprovante. NÃO chame a agenda "criar" antes dele.' end ||
      $r$

Como usar:
1. Responda primeiro ao que a pessoa disse. Chame a ferramenta só quando o próximo passo do roteiro for um template. Um template por resposta: cada um termina com uma pergunta, então espere a resposta antes do próximo. Junto do template você pode escrever UMA frase curta sua, respondendo ao que ela acabou de dizer, e mais nada.
2. Sequência (templates de atendimento, na ordem da lista): saudação, técnica, valor + resultado, mora na região, horário, pitch. Pule o que a conversa já cobriu: se ela já contou o que incomoda, não use a saudação; se já pediu para marcar, vá ao passo do horário; se já disse onde mora, não pergunte de novo. Nunca repita um template já enviado (veja "O que o sistema registrou" e o resumo da ferramenta).
3. Avulsos (riscos, anestesia, pagamento, duração, mesmo dia, endereço, formação): só quando ela perguntar aquilo, uma vez.
4. Se a ferramenta responder sucesso:false, não diga que enviou: siga em texto, normalmente.
5. O template "valor + resultado" já traz a média de valor: pode ser dita sem a pessoa perguntar. Fora dele, continue seguindo "Sobre a avaliação inicial".

Dinheiro:$r$ ||
      format($r$
- Avaliação: R$ %s. Sinal antecipado para reservar o horário: %s%% (R$ %s); o restante (R$ %s) é pago no dia da consulta, na clínica. Vale também para consulta on-line.
- Desconto: até %s%% e SOMENTE para pagamento à vista. Parcelamento: em até %sx sem juros. Não ofereça nenhum outro desconto.
- Chave Pix: %s. Favorecido (nome que aparece no comprovante): %s.$r$,
        coalesce(round(c.avaliacao_valor)::int::text, '(não cadastrado)'),
        coalesce(c.avaliacao_sinal_percentual::text, '(não cadastrado)'),
        coalesce(round(c.avaliacao_valor * c.avaliacao_sinal_percentual / 100)::int::text, '(não cadastrado)'),
        coalesce((round(c.avaliacao_valor) - round(c.avaliacao_valor * c.avaliacao_sinal_percentual / 100))::int::text, '(não cadastrado)'),
        coalesce(c.desconto_a_vista_ate_pct::text, '(não cadastrado)'),
        coalesce(c.parcelamento::text, '(não cadastrado)'),
        coalesce(c.chave_pix, '(não cadastrado)'),
        coalesce(c.pix_favorecido, '(não cadastrado)')) ||
      format($r$

Horário e comprovante:
- Ofereça duas opções em dias diferentes, só da lista "HORÁRIOS LIVRES", como já está nas regras.
- Quando ela ESCOLHER o horário, NÃO chame a agenda ainda. Envie o template "pitch" (ele traz a chave Pix) e escreva na mesma resposta UMA frase com o valor: "O sinal é de R$ %s (%s%% da avaliação) e o restante você acerta no dia." Depois espere.
- Quando chegar o comprovante (o texto da mensagem traz a leitura da imagem), confira: (1) valor pago maior ou igual a R$ %s; (2) favorecido igual ou muito parecido com o cadastrado; (3) pagamento de hoje e concluído (não "agendado"). Se tudo bater: peça o nome completo se ainda não tiver (nome_agent) e só então chame a agenda "criar" com o horário combinado, escrevendo na observação do compromisso "sinal conferido pela Helô:" seguido dos dados reais lidos no comprovante (valor pago, favorecido e data), por exemplo "sinal conferido pela Helô: R$ 65, Clínica Aurea, 24/12". Nunca escreva as palavras "valor, favorecido, data" literalmente. A confirmação sai da ferramenta, como sempre. Se algo não bater ou a leitura não trouxer o dado: peça com naturalidade que reenvie o comprovante, dizendo só o que faltou; nunca acuse. Nunca diga "marcado" antes de a ferramenta confirmar.
- Se ela quiser pagar depois ou só no dia: explique uma vez, com educação, que o sinal é o que reserva o horário; deixe a porta aberta, sem insistir.
- Se o horário sumir da lista enquanto ela paga, avise e ofereça outras duas opções.$r$,
        coalesce(round(c.avaliacao_valor * c.avaliacao_sinal_percentual / 100)::int::text, '(não cadastrado)'),
        coalesce(c.avaliacao_sinal_percentual::text, '(não cadastrado)'),
        coalesce(round(c.avaliacao_valor * c.avaliacao_sinal_percentual / 100)::int::text, '(não cadastrado)')) ||
      $r$

Segurança e atendimento: se perguntarem sobre segurança, pode dizer que a clínica tem regulamentação e aprovação da Anvisa e dos órgãos de saúde.$r$ ||
      case when c.id = 39 then $r$ Sobre a cicatriz, pode dizer que o corte é feito na dobra natural da pele e a cicatriz fica praticamente invisível.$r$ else '' end ||
      case when c.tipo_avaliacao = 'Presencial' then $r$
A avaliação é só presencial. Se a pessoa mora longe, diga isso com naturalidade e deixe a decisão com ela; não ofereça on-line.$r$
           when c.tipo_avaliacao = 'Ambas' then $r$
A avaliação pode ser presencial ou on-line, com o mesmo sinal. Se a pessoa não mora na região, ofereça a on-line (mesmos dias e horários). Ao chamar a agenda "criar", informe o campo modalidade: "Online" para on-line ou "Presencial" para presencial. O pagamento do sinal e o comprovante valem igual nas duas.$r$
           else '' end
    else c.observacoes_atendimento end as observacoes_atendimento,
    (c.transferencia_para_especialista and not coalesce(c.usa_roteiro_templates, false)) as transferencia_para_especialista, c.whatsapp as clinica_whatsapp,
    c.usa_roteiro_templates as usa_roteiro_templates, c.roteiro_para_no_horario,
    (c.roteiro_para_no_horario is true and c.usa_roteiro_templates is true and exists (select 1 from mensagens mh join templates th on th.id = mh.template_id where mh.lead_id = l.id and th.clinica_id = c.id and th.nome ilike '%hor%rio%')) as parou_no_horario, c.avaliacao_sinal_percentual, c.chave_pix, c.pix_favorecido, c.desconto_a_vista_ate_pct,
    e.id as especialidade_id, e.nome as especialidade_nome,
    e.ativa as especialidade_ativa, e.como_abordar_pausada,
    (select count(*) from mensagens m where m.lead_id = l.id) as total_mensagens
  from leads l
  left join clinicas c on c.id = l.clinica_id
  left join especialidades e on e.id = l.especialidade_interesse_id
  where l.id = $1::int
)
select ctx.*,
  (coalesce(ctx.lead_atendimento_ia, '') <> 'pause') as trava4_ok,
  -- Trava 6: etapas em que a Helo nunca responde (lead fora do funil ou ja encerrado).
  (coalesce(ctx.lead_etapa, '') not in ('Outros Contatos','Comparecimento','Venda Ganha','Venda Perdida')) as trava6_ok,
  case when ctx.clinica_id is null then false
       when ctx.clinica_ativa is not true then false
       when ctx.modo_atendimento in ('Pausada','Só humano') then false
       when ctx.modo_atendimento = 'Só marketing'
            and coalesce(ctx.lead_origem,'') not in ('Meta Ads','Google Ads') then false
       when ctx.parou_no_horario then false
       else true end as trava1_ok,
  case when ctx.clinica_id is null then 'lead sem clínica vinculada'
       when ctx.clinica_ativa is not true then 'clínica inativa'
       when ctx.modo_atendimento in ('Pausada','Só humano') then 'modo ' || ctx.modo_atendimento
       when ctx.modo_atendimento = 'Só marketing'
            and coalesce(ctx.lead_origem,'') not in ('Meta Ads','Google Ads')
            then 'Só marketing, lead de origem orgânica'
       when ctx.parou_no_horario then 'roteiro do CRC: a Helô parou depois do MSG 04 Horário, assumir o atendimento'
       else null end as trava1_motivo,
  (ctx.atendimento_delay_minutos is null or ctx.total_mensagens > 0) as trava2_ok,
  (ctx.especialidade_id is null or ctx.especialidade_ativa) as trava3_ok,

  (ctx.atendimento_delay_minutos is null
     or ctx.lead_criado_em <= now() - (ctx.atendimento_delay_minutos || ' minutes')::interval
  ) as trava5_ok,
  case when ctx.atendimento_delay_minutos is not null
            and ctx.lead_criado_em > now() - (ctx.atendimento_delay_minutos || ' minutes')::interval
       then 'aguardando ' || ctx.atendimento_delay_minutos || ' min desde o primeiro contato (prioridade para atendimento humano)'
       else null end as trava5_motivo,

  nullif(array_to_string(ctx.formas_pagamento, ', '), '') as formas_pagamento_texto,

  case when ctx.parcelamento is null then null
       else 'em até ' || ctx.parcelamento || 'x' end as parcelamento_texto,

  (select nullif(string_agg(
            (cv->>'nome') || ' (' || coalesce(
              (select string_agg(e3.nome, ', ' order by e3.nome)
                 from especialidades e3
                where e3.id in (
                  select v::int
                    from jsonb_array_elements_text(
                           case when jsonb_typeof(cv->'especialidade_ids') = 'array'
                                then cv->'especialidade_ids' else '[]'::jsonb end) v
                   where v ~ '^[0-9]+$')),
              'nenhum procedimento coberto') || ')',
            '; ' order by cv->>'nome'), '')
     from jsonb_array_elements(
            case when jsonb_typeof(ctx.convenios) = 'array'
                 then ctx.convenios else '[]'::jsonb end) cv
    where coalesce(cv->>'nome', '') <> '') as convenios_texto,

  nullif(array_to_string(ctx.classe_economica, ', '), '') as classe_economica_texto,

  case when ctx.faixa_etaria_de is not null and ctx.faixa_etaria_ate is not null
         then 'de ' || ctx.faixa_etaria_de || ' a ' || ctx.faixa_etaria_ate || ' anos'
       when ctx.faixa_etaria_de is not null
         then 'a partir de ' || ctx.faixa_etaria_de || ' anos'
       when ctx.faixa_etaria_ate is not null
         then 'até ' || ctx.faixa_etaria_ate || ' anos'
       else null end as faixa_etaria_texto,

  nullif(array_to_string(ctx.principais_dores, ', '), '') as principais_dores_texto,

  case when ctx.tem_avaliacao_inicial is null then null
       when ctx.tem_avaliacao_inicial then 'sim' else 'não' end as tem_avaliacao_texto,
  case when ctx.avaliacao_gratuita is null then null
       when ctx.avaliacao_gratuita then 'sim' else 'não' end as avaliacao_gratuita_texto,
  case when ctx.avaliacao_abate_procedimento is null then null
       when ctx.avaliacao_abate_procedimento then 'sim' else 'não' end as avaliacao_abate_texto,
  case when ctx.avaliacao_valor is null then null
       else 'R$ ' || regexp_replace(round(ctx.avaliacao_valor)::bigint::text, '(\d)(?=(\d{3})+(?!\d))', '\1.', 'g')
  end as avaliacao_valor_texto,
  case when ctx.helo_pode_informar_valor is null then null
       when ctx.helo_pode_informar_valor then 'sim' else 'não' end as pode_informar_valor_texto,

  (select coalesce(json_agg(json_build_object('nome',e2.nome,'duracao_minutos',e2.duracao_minutos,'valor_medio_de',ce.valor_medio_de,'valor_medio_ate',ce.valor_medio_ate) order by e2.nome),'[]'::json)
     from especialidades e2
     join clinica_especialidades ce on ce.especialidade_id = e2.id and ce.clinica_id = ctx.clinica_id
    where e2.ativa) as especialidades_ativas,
  (select coalesce(json_agg(json_build_object('nome',e4.nome,'como_abordar',e4.como_abordar_pausada) order by e4.nome),'[]'::json)
     from especialidades e4 where not e4.ativa and e4.como_abordar_pausada is not null) as roteiro_das_pausadas,
  (select coalesce(json_agg(json_build_object('objecao',o.objecao,'resposta',o.resposta) order by o.id),'[]'::json)
     from objecoes o where o.clinica_id = ctx.clinica_id) as objecoes,
  (select coalesce(json_agg(json_build_object('remetente_tipo',h.remetente_tipo,'texto',h.texto,'criado_em',h.criado_em,'regra',h.regra) order by h.criado_em),'[]'::json)
     from (select * from mensagens m where m.lead_id = ctx.lead_id order by m.criado_em desc limit 20) h) as historico,

  (select coalesce(json_agg(json_build_object('especialidade', e5.nome, 'status', ag.status, 'data_consulta', ag.data_consulta) order by ag.data_consulta desc),'[]'::json)
     from agendamentos ag
     left join especialidades e5 on e5.id = ag.especialidade_id
    where ag.lead_id = ctx.lead_id) as historico_agendamentos,
  (exists (select 1 from agendamentos ag2 where ag2.lead_id = ctx.lead_id and ag2.status = 'Compareceu')) as ja_e_paciente
from ctx;