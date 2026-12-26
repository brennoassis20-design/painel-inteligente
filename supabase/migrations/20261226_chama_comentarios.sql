-- Chama Acesa: comentários prontos nas conquistas da Comunidade. Idempotente e aditivo: só cria uma tabela nova.
-- Um comentário por pessoa em cada conquista (trocar = atualizar a frase). `frase` é o código da frase em lib/chama-acesa/frases.ts;
-- o servidor confere se ela existe, então frase nova não pede SQL. Mesmo padrão de chama_reacoes: só a chave de serviço acessa.
create table if not exists public.chama_comentarios (
  feed_id uuid not null references public.chama_feed (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  frase text not null check (frase ~ '^[a-z0-9_]{1,40}$'),
  criado timestamptz not null default now(),
  primary key (feed_id, user_id)
);
create index if not exists chama_comentarios_user_idx on public.chama_comentarios (user_id);

alter table public.chama_comentarios enable row level security;
revoke all on public.chama_comentarios from anon, authenticated;
