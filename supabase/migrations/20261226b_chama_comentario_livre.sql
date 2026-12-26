-- Chama Acesa: comentário livre (Premium) e revisão de denúncias. Idempotente e aditivo: rode ANTES de publicar o código novo.
-- O código antigo continua funcionando: ele ignora comentário com frase 'livre'.
alter table public.chama_comentarios add column if not exists texto text;
alter table public.chama_comentarios add column if not exists oculto boolean not null default false;   -- escondido por denúncias, esperando revisão
alter table public.chama_comentarios add column if not exists liberado boolean not null default false; -- revisado e mantido: denúncia nova não esconde sozinha
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'chama_comentarios_texto_ok') then
    alter table public.chama_comentarios add constraint chama_comentarios_texto_ok
      check ((frase = 'livre') = (texto is not null) and (texto is null or char_length(texto) between 1 and 120));
  end if;
end $$;

-- Quem aceitou as regras da Comunidade; `suspenso` tira só a escrita livre (as frases prontas continuam).
create table if not exists public.chama_comentaristas (
  user_id uuid primary key references auth.users (id) on delete cascade,
  regras_em timestamptz not null default now(),
  suspenso boolean not null default false
);
alter table public.chama_comentaristas enable row level security;
revoke all on public.chama_comentaristas from anon, authenticated;

-- Denúncias: agora também de comentário (feed_id + texto denunciado) e de perfil; `resolvido` = já revisada.
alter table public.chama_denuncias add column if not exists feed_id uuid references public.chama_feed (id) on delete set null;
alter table public.chama_denuncias add column if not exists texto text;
alter table public.chama_denuncias add column if not exists resolvido timestamptz;
create unique index if not exists chama_denuncias_comentario_uma on public.chama_denuncias (feed_id, alvo_user, quem) where feed_id is not null and resolvido is null;
create index if not exists chama_denuncias_abertas_idx on public.chama_denuncias (criado desc) where resolvido is null;
