-- NÃO APLICADO. Chama Acesa: chat 1 a 1 entre irmãos (só texto). Idempotente e aditivo: só cria tabelas novas.
-- Aplicar pelo SQL Editor do Supabase só depois de revisar. O app fala pela rota /api/membros/chama-chat com a chave de serviço
-- (sempre conferindo o usuário logado e a amizade mútua sem bloqueio). Como em 20261212_chama_amigos.sql:
-- RLS ligado, sem política e sem acesso para anon/authenticated (a chave de serviço ignora o RLS).
-- Pré-requisito: 20261212_chama_amigos.sql (chama_seguindo, chama_bloqueios).

-- Uma conversa por par de pessoas: user_a < user_b (texto do uuid), então o par é único nas duas ordens.
-- criada_premium = quem começou era Premium naquele momento (regra "premium_inicia": o outro lado pode responder sem ser Premium).
-- push_a / push_b = último aviso enviado a user_a / user_b (no máximo 1 a cada 2 min por conversa).
create table if not exists public.chama_conversas (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users (id) on delete cascade,
  user_b uuid not null references auth.users (id) on delete cascade,
  criada_por uuid not null references auth.users (id) on delete cascade,
  criada_premium boolean not null default false,
  criado timestamptz not null default now(),
  ultima_msg text,
  ultima_em timestamptz,
  ultima_autor uuid,
  push_a timestamptz,
  push_b timestamptz,
  check (user_a < user_b),
  check (criada_por = user_a or criada_por = user_b),
  unique (user_a, user_b)
);
-- Listar as conversas de cada pessoa, da mais recente para a mais antiga (user_a e user_b têm cada um o seu índice).
create index if not exists chama_conversas_a_idx on public.chama_conversas (user_a, ultima_em desc nulls last);
create index if not exists chama_conversas_b_idx on public.chama_conversas (user_b, ultima_em desc nulls last);

-- id vem do aparelho (uuid): reenviar a mesma mensagem nunca duplica. `apagada` = o autor apagou (a tela mostra "Mensagem apagada").
create table if not exists public.chama_mensagens (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.chama_conversas (id) on delete cascade,
  autor uuid not null references auth.users (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 4000),
  criado timestamptz not null default now(),
  apagada boolean not null default false
);
create index if not exists chama_mensagens_conversa_idx on public.chama_mensagens (conversa_id, criado desc);
-- Limite de envio (20/min e 200/dia por pessoa) e contagem de não lidas.
create index if not exists chama_mensagens_autor_idx on public.chama_mensagens (autor, criado desc);

-- Até onde cada pessoa já leu cada conversa (não lidas = mensagens do outro depois de lida_ate).
create table if not exists public.chama_chat_lidas (
  conversa_id uuid not null references public.chama_conversas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  lida_ate timestamptz not null default now(),
  primary key (conversa_id, user_id)
);

-- Denúncias para o admin ver depois (a rota nunca devolve esta tabela ao app).
create table if not exists public.chama_denuncias (
  id uuid primary key default gen_random_uuid(),
  quem uuid not null references auth.users (id) on delete cascade,
  alvo_user uuid not null references auth.users (id) on delete cascade,
  conversa_id uuid references public.chama_conversas (id) on delete set null,
  mensagem_id uuid references public.chama_mensagens (id) on delete set null,
  motivo text not null check (motivo in ('spam', 'assedio', 'conteudo', 'outro')),
  criado timestamptz not null default now()
);
create index if not exists chama_denuncias_criado_idx on public.chama_denuncias (criado desc);
create index if not exists chama_denuncias_quem_idx on public.chama_denuncias (quem, criado desc);

alter table public.chama_conversas enable row level security;
alter table public.chama_mensagens enable row level security;
alter table public.chama_chat_lidas enable row level security;
alter table public.chama_denuncias enable row level security;

revoke all on public.chama_conversas from anon, authenticated;
revoke all on public.chama_mensagens from anon, authenticated;
revoke all on public.chama_chat_lidas from anon, authenticated;
revoke all on public.chama_denuncias from anon, authenticated;
