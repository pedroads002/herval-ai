-- 10/12/2026 — Conexão self-service de WhatsApp por clínica (Evolution API +
-- QR Code), pedido explícito do dono: cada clínica (cliente_admin e
-- cliente_operacional) deve poder conectar/reconectar/desconectar o próprio
-- WhatsApp direto pelo painel, sem depender do administrador do sistema.
--
-- Esta tabela guarda só o STATUS da conexão (QR code, número conectado, erro),
-- separada de `clinicas` de propósito: `clinicas.instancia_whatsapp` continua
-- sendo o identificador estável da instância (quem o lê hoje — o workflow
-- "Helô - base" — não muda), enquanto esta tabela muda com frequência bem
-- maior (a cada QR novo, a cada evento de conexão) e não tem nada a ver com o
-- cadastro da clínica.
--
-- Toda ESCRITA nesta tabela acontece dentro do n8n, com a credencial Postgres
-- que já existe ("Supabase - Helô"), do mesmo jeito que todo o resto da
-- integração Evolution já funciona hoje (ver `reativacao-por-inatividade-12h.sql`,
-- `transferencia-para-especialista.sql`) — nunca pela sessão do cliente. Isso é
-- deliberado: o dono decidiu que cliente_admin E cliente_operacional podem
-- conectar/desconectar, mas a RLS de UPDATE de `clinicas` só libera
-- cliente_admin; gravar via n8n evita ter que afrouxar aquela policy.

create table if not exists public.integracoes_whatsapp (
  clinica_id integer primary key references public.clinicas(id) on delete cascade,
  instance_name text,
  status text not null default 'desconectado'
    check (status in (
      'desconectado', 'preparando', 'aguardando_qr', 'qr_expirado',
      'conectando', 'conectado', 'erro'
    )),
  numero_conectado text,
  qr_code_base64 text,
  qr_gerado_em timestamptz,
  qr_expira_em timestamptz,
  conectado_em timestamptz,
  erro_mensagem text,
  atualizado_em timestamptz not null default now()
);

alter table public.integracoes_whatsapp enable row level security;

-- Só leitura pela sessão do usuário (cliente_admin, cliente_operacional,
-- colaborador_crc vinculado, ou herval_admin) — mesmas três funções já usadas
-- na policy de SELECT de `clinicas`. Sem policy de INSERT/UPDATE para
-- `authenticated`: igual ao padrão já usado em `helo_estado`/`helo_memoria`/
-- `convites` (RLS ligado, zero policy de escrita — só o n8n grava, com
-- credencial Postgres direta, que ignora RLS).
create policy "Le a propria integracao de whatsapp"
  on public.integracoes_whatsapp
  for select
  using (
    public.eh_herval_admin()
    or clinica_id = public.operacao_do_usuario()
    or public.clinica_vinculada_ao_colaborador(clinica_id)
  );

comment on table public.integracoes_whatsapp is
  'Status da conexão WhatsApp (Evolution API) de cada clínica — QR code, número conectado, erro. Só o n8n grava; o painel só lê.';
