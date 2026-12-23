-- Chama Acesa: Ofensiva com amigos (22/12, cópia da Friend Streak do Duolingo). Aditivo: só cria a tabela nova.
-- Uma linha por dupla (a < b). Convite pendente → o amigo aceita (ativa) ou recusa. Conta +1 dia quando os dois
-- concluem o devocional na mesma data (SP); passou um dia sem os dois, zera (cálculo na leitura; o recorde fica).
-- Marcos (7, 14, 30...) ficam em `marcos`; cada um paga talentos aos dois uma vez só (idempotência no extras de cada um).
-- Como as outras tabelas do Chama: RLS ligado, sem política (só a chave de serviço, pela rota /api/membros/chama-ofensiva-amigos).
create table if not exists public.chama_ofensiva_amigos (
  id uuid primary key default gen_random_uuid(),
  area_id integer not null,
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  convidou uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pendente' check (status in ('pendente', 'ativa', 'recusada', 'encerrada')),
  dias integer not null default 0,
  ultimo_dia date,
  recorde integer not null default 0,
  marcos integer[] not null default '{}',
  lembretes jsonb not null default '{}'::jsonb,
  criado timestamptz not null default now(),
  aceito_em timestamptz,
  encerrado_em timestamptz,
  check (a < b),
  check (convidou = a or convidou = b)
);
-- Uma ofensiva viva (pendente ou ativa) por dupla.
create unique index if not exists chama_ofensiva_amigos_par_vivo on public.chama_ofensiva_amigos (area_id, a, b) where status in ('pendente', 'ativa');
create index if not exists chama_ofensiva_amigos_a_idx on public.chama_ofensiva_amigos (a, status);
create index if not exists chama_ofensiva_amigos_b_idx on public.chama_ofensiva_amigos (b, status);
alter table public.chama_ofensiva_amigos enable row level security;
revoke all on public.chama_ofensiva_amigos from anon, authenticated;
