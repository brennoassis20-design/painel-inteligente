-- Chama Acesa: Duelo da Palavra (01/01/2027). Aditivo: só cria a tabela nova.
-- Um amigo chama o outro (pendente), o outro aceita (sala), os dois entram e o duelo começa junto (ativo) com as MESMAS
-- perguntas, sorteadas no servidor. Quem acertar mais vence (fim); acertos iguais = empate (vencedor nulo).
-- As respostas de cada um ficam em coluna própria: um nunca grava por cima do outro.
-- Como as outras tabelas do Chama: RLS ligado, sem política (só a chave de serviço, pela rota /api/membros/chama-duelo).
create table if not exists public.chama_duelos (
  id uuid primary key default gen_random_uuid(),
  area_id integer not null,
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pendente' check (status in ('pendente', 'sala', 'ativo', 'fim', 'recusado', 'cancelado', 'expirado')),
  perguntas jsonb not null,
  respostas_a jsonb not null default '[]'::jsonb,
  respostas_b jsonb not null default '[]'::jsonb,
  a_viu timestamptz,
  b_viu timestamptz,
  acertos_a integer,
  acertos_b integer,
  vencedor uuid references auth.users (id) on delete set null,
  criado timestamptz not null default now(),
  aceito_em timestamptz,
  inicio_em timestamptz,
  fim_em timestamptz,
  check (a <> b)
);
-- Um duelo vivo por dupla, não importa quem chamou.
create unique index if not exists chama_duelos_par_vivo on public.chama_duelos (area_id, least(a, b), greatest(a, b)) where status in ('pendente', 'sala', 'ativo');
create index if not exists chama_duelos_a_idx on public.chama_duelos (a, status);
create index if not exists chama_duelos_b_idx on public.chama_duelos (b, status);
alter table public.chama_duelos enable row level security;
revoke all on public.chama_duelos from anon, authenticated;
