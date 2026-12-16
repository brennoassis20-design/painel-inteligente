-- APLICADO em 16/12/2026 (Claude, via conector). Chama Acesa: caixa-preta dos erros que acontecem no celular.
-- Cada erro da tela (tela branca, falha de função) é gravado aqui pela rota /api/chama-erro. Só o servidor lê/grava (RLS sem políticas).
-- Ver os últimos: select criado_em, plataforma, tela, mensagem, aparelho from chama_erros order by criado_em desc limit 50;

create table if not exists public.chama_erros (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  user_id uuid,
  plataforma text,
  tela text,
  mensagem text not null,
  pilha text,
  url text,
  aparelho text,
  versao text,
  recuperou boolean not null default false
);

alter table public.chama_erros enable row level security;
create index if not exists chama_erros_criado_idx on public.chama_erros (criado_em desc);
