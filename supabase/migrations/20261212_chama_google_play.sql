-- NÃO APLICADO. Chama Acesa no Google Play: liga cada purchaseToken ao e-mail de quem comprou.
-- Serve para as notificações do Google (renovação/cancelamento) acharem de quem é a assinatura.
-- Aplicar pelo SQL Editor do Supabase só depois de revisar. Aditivo: tabela nova, sem mexer nas existentes.
create table if not exists public.chama_google_play (
  purchase_token text primary key,
  email text not null,
  area_id integer not null,
  sku text not null check (sku in ('premium_mensal', 'premium_vitalicio')),
  order_id text,
  status text not null default 'active' check (status in ('active', 'expired', 'refunded')),
  expira_em timestamptz,
  criado timestamptz not null default now(),
  atualizado timestamptz not null default now()
);
create index if not exists chama_google_play_email_idx on public.chama_google_play (lower(email));
-- Só o servidor (chave de serviço) lê e grava: RLS ligado e sem política para o público.
alter table public.chama_google_play enable row level security;
