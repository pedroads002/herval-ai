-- Leitura de vendas pelo colaborador_crc (aplicada em produção em 15/12/2026,
-- migration `vendas_leitura_colaborador`, com OK do dono).
--
-- Antes: a regra de SELECT de `vendas` só liberava herval_admin e cliente da
-- clínica; o colaborador via 0 vendas e faturamento zero (leads, agendamentos,
-- clínicas e eventos de etapa já o liberavam pelo vínculo).
-- Agora: o colaborador lê as vendas dos leads das clínicas com vínculo ATIVO
-- em colaborador_clinicas. Só leitura; não altera as regras existentes e não
-- dá permissão de registrar, corrigir nem apagar venda.
--
-- Desfazer: drop policy le_vendas_do_colaborador_vinculado on public.vendas;

create policy le_vendas_do_colaborador_vinculado
  on public.vendas
  for select
  to authenticated
  using (
    exists (
      select 1
        from public.leads l
       where l.id = vendas.lead_id
         and public.clinica_vinculada_ao_colaborador(l.clinica_id)
    )
  );
