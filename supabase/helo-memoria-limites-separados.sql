-- =============================================================================
-- Herval AI · Memória da Helô: limites separados por camada (igual para toda clínica)
-- Status: APLICADA em 18/12/2026 com OK do dono (6 gerais + 6 próprias por clínica).
--
-- Antes: a Helô lia no máximo 10 regras por clínica, somando as gerais com as da
-- clínica; as gerais ocupavam quase tudo e sobrava 1 vaga própria por clínica.
-- Agora: até 6 regras GERAIS em uso (valem para todas) e até 6 PRÓPRIAS por
-- clínica, iguais para todas. A Helô lê no máximo 12 (6 + 6).
--
-- O gatilho só confere na hora de APROVAR (inserir ou mudar para "aprovada").
-- Editar o texto de uma regra que já está em uso não é bloqueado, para não travar
-- o painel enquanto as gerais ainda estão acima de 6 (hoje 9). Enquanto estiver
-- acima, nenhuma regra geral nova pode ser aprovada e a leitura da Helô pega só
-- as 6 primeiras gerais: por isso é preciso arquivar 3 antes de reativar a Helô.
--
-- Desfazer: recolocar a função da migration `helo-memoria-painel.sql` (limite 10).
-- =============================================================================

create or replace function public.helo_memoria_limite_vagas()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  limite_gerais constant integer := 6;
  limite_proprias constant integer := 6;
  em_uso integer;
begin
  if new.status <> 'aprovada' then
    return new;
  end if;

  -- Regra que já estava em uso na mesma camada: só está sendo editada.
  if tg_op = 'UPDATE' and old.status = 'aprovada'
     and old.clinica_id is not distinct from new.clinica_id then
    return new;
  end if;

  select count(*) into em_uso
    from helo_memoria
   where status = 'aprovada'
     and clinica_id is not distinct from new.clinica_id
     and id is distinct from new.id;

  if new.clinica_id is null then
    if em_uso + 1 > limite_gerais then
      raise exception 'helo_memoria_sem_vaga_geral: ja ha % regras gerais em uso (maximo %). Arquive uma antes.', em_uso, limite_gerais;
    end if;
  else
    if em_uso + 1 > limite_proprias then
      raise exception 'helo_memoria_sem_vaga_propria: esta clinica ja tem % regras proprias em uso (maximo %). Arquive uma antes.', em_uso, limite_proprias;
    end if;
  end if;

  return new;
end;
$$;
