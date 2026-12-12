-- NÃO APLICADO. Chama Acesa: amigos (seguir), feed de conquistas e reações. Idempotente e aditivo: só cria tabelas novas.
-- Aplicar pelo SQL Editor do Supabase só depois de revisar. O app grava pela rota /api/membros/chama-amigos com a chave de serviço
-- (sempre conferindo o usuário logado). Como as tabelas mp_*, ninguém fala direto com estas tabelas pelo navegador:
-- RLS ligado, sem política e sem acesso para anon/authenticated (a chave de serviço ignora o RLS).
-- Pré-requisito: chama_perfil já existe (20261123_chama_acesa.sql, com codigo, nome_exibicao, foto_url e mostrar_no_ranking).

-- Quem segue quem. Seguir não precisa de aceite; os dois lados seguindo = amigos.
create table if not exists public.chama_seguindo (
  seguidor uuid not null references auth.users (id) on delete cascade,
  seguido uuid not null references auth.users (id) on delete cascade,
  criado timestamptz not null default now(),
  primary key (seguidor, seguido),
  check (seguidor <> seguido)
);
create index if not exists chama_seguindo_seguido_idx on public.chama_seguindo (seguido);

-- Bloqueios (a rota apaga o seguir nas duas direções ao bloquear).
create table if not exists public.chama_bloqueios (
  quem uuid not null references auth.users (id) on delete cascade,
  bloqueado uuid not null references auth.users (id) on delete cascade,
  criado timestamptz not null default now(),
  primary key (quem, bloqueado),
  check (quem <> bloqueado)
);
create index if not exists chama_bloqueios_bloqueado_idx on public.chama_bloqueios (bloqueado);

-- Feed: eventos gerados pelo servidor (meta batida, chama restaurada, plano concluído, subiu de liga, marco de versículos).
-- chave = identifica o evento por pessoa (ex.: "meta:30"), para nunca repetir. ultimo_push = último aviso de reação (no máximo 1 a cada 30 min).
create table if not exists public.chama_feed (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('meta', 'restaurada', 'plano', 'liga', 'versos')),
  dados jsonb not null default '{}'::jsonb,
  chave text,
  ultimo_push timestamptz,
  criado timestamptz not null default now()
);
create index if not exists chama_feed_user_criado_idx on public.chama_feed (user_id, criado desc);
-- Índice único completo (não parcial): o upsert on_conflict=user_id,chave da rota precisa dele. Chave nula não conflita.
create unique index if not exists chama_feed_chave_idx on public.chama_feed (user_id, chave);

-- Reações: 🔥 aquecer e 🙏 amém (uma de cada tipo por pessoa e evento).
create table if not exists public.chama_reacoes (
  feed_id uuid not null references public.chama_feed (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('aquecer', 'amem')),
  criado timestamptz not null default now(),
  primary key (feed_id, user_id, tipo)
);
create index if not exists chama_reacoes_feed_idx on public.chama_reacoes (feed_id, criado);

-- Limite de buscas por código/e-mail (30 por hora por pessoa), para ninguém varrer contas.
create table if not exists public.chama_buscas (
  user_id uuid not null references auth.users (id) on delete cascade,
  criado timestamptz not null default now()
);
create index if not exists chama_buscas_user_idx on public.chama_buscas (user_id, criado desc);

-- Procura rápida pelo código da conta (já é único em chama_perfil.codigo).
create index if not exists chama_perfil_codigo_idx on public.chama_perfil (codigo);

alter table public.chama_seguindo enable row level security;
alter table public.chama_bloqueios enable row level security;
alter table public.chama_feed enable row level security;
alter table public.chama_reacoes enable row level security;
alter table public.chama_buscas enable row level security;

revoke all on public.chama_seguindo from anon, authenticated;
revoke all on public.chama_bloqueios from anon, authenticated;
revoke all on public.chama_feed from anon, authenticated;
revoke all on public.chama_reacoes from anon, authenticated;
revoke all on public.chama_buscas from anon, authenticated;
