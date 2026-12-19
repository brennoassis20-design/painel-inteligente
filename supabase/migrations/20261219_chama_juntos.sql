-- Chama Acesa: Devocional juntos (19/12). Aditivo: só cria a tabela nova.
-- Um convite por par e por dia: "faz o devocional de hoje comigo". Cada um faz no seu horário; quando os dois
-- concluem o dia na mesma data (horário de SP), o par fica completo e os dois ganham um baú (id "juntos:<id>").
-- Como as outras tabelas do Chama: RLS ligado, sem política (só a chave de serviço, pela rota /api/membros/chama-juntos).
create table if not exists public.chama_juntos (
  id uuid primary key default gen_random_uuid(),
  area_id integer not null,
  de uuid not null references auth.users (id) on delete cascade,
  para uuid not null references auth.users (id) on delete cascade,
  dia date not null,
  criado timestamptz not null default now(),
  -- Último "Lembrar" enviado (no máximo 1 a cada 3 h por convite).
  lembrado_em timestamptz,
  -- Quando os dois concluíram (marca uma vez só: quem ganha a corrida manda o aviso).
  completo_em timestamptz,
  check (de <> para),
  unique (area_id, dia, de, para)
);
create index if not exists chama_juntos_de_idx on public.chama_juntos (de, dia desc);
create index if not exists chama_juntos_para_idx on public.chama_juntos (para, dia desc);
alter table public.chama_juntos enable row level security;
revoke all on public.chama_juntos from anon, authenticated;
