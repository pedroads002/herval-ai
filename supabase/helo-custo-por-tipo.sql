-- Helô · custo estimado por TIPO de gasto (view só de leitura, aditiva).
-- Aplicado em 17/12/2026 (migration helo_custo_por_tipo), com OK do dono.
-- Tipos medidos: resposta_helo (Supervisor1, de helo_custo), auditor_diario e auditor_teste (de helo_avaliacoes).
-- NÃO medidos ainda: lembretes (Secretary Agent), Whisper, visão de imagem e respostas de 01/12 até 02/12 12h54 UTC.
-- Desfazer: drop view public.helo_custo_por_tipo;
create or replace view public.helo_custo_por_tipo as
with base as (
  select (criado_em at time zone 'America/Sao_Paulo')::date as dia, clinica_id, 'resposta_helo'::text as tipo,
         tokens_entrada, tokens_saida
    from public.helo_custo
  union all
  select (avaliado_em at time zone 'America/Sao_Paulo')::date, clinica_id,
         case when origem = 'diario' then 'auditor_diario' else 'auditor_teste' end,
         tokens_entrada, tokens_saida
    from public.helo_avaliacoes
)
select b.dia, b.clinica_id, b.tipo,
       count(*) as chamadas,
       sum(b.tokens_entrada) as tokens_entrada,
       sum(b.tokens_saida) as tokens_saida,
       round(sum((coalesce(b.tokens_entrada,0) + coalesce(b.tokens_saida,0))::numeric * coalesce(p.usd_por_milhao_tokens,0) / 1000000.0), 4) as custo_usd_estimado
  from base b
  left join lateral (select hp.usd_por_milhao_tokens from public.helo_precos hp
                      where hp.vigencia_de <= b.dia order by hp.vigencia_de desc limit 1) p on true
 group by b.dia, b.clinica_id, b.tipo;
revoke all on table public.helo_custo_por_tipo from anon, authenticated;
