-- NÃO APLICADO. Chama Acesa: foto e áudio no chat 1 a 1 (só Premium envia). Idempotente e aditivo.
-- Aplicar pelo SQL Editor do Supabase ANTES de publicar o código novo (o app passa a ler as colunas novas).
-- Pré-requisito: 20261214_chama_chat.sql (já aplicada).
-- Bucket PRIVADO (sem políticas = ninguém lê pela chave anônima; só o servidor, com a chave de serviço, e sempre por URL assinada curta).
-- Mídia leve: foto até 600 KB, áudio até 500 KB (o bucket aceita até 600 KB). Os arquivos são apagados após 30 dias pela rota de limpeza.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chama-chat', 'chama-chat', false, 614400, array['image/jpeg', 'image/webp', 'audio/mp4', 'audio/webm'])
on conflict (id) do update set public = false, file_size_limit = 614400, allowed_mime_types = array['image/jpeg', 'image/webp', 'audio/mp4', 'audio/webm'];

-- Mensagem de mídia: o caminho no bucket é <conversa_id>/<mensagem_id>.<ext>. A legenda (opcional) fica em `texto`.
alter table public.chama_mensagens add column if not exists tipo text not null default 'texto';
alter table public.chama_mensagens add column if not exists midia_path text;
alter table public.chama_mensagens add column if not exists midia_mime text;
alter table public.chama_mensagens add column if not exists midia_bytes integer;
alter table public.chama_mensagens add column if not exists duracao_s integer;
alter table public.chama_mensagens add column if not exists largura integer;
alter table public.chama_mensagens add column if not exists altura integer;
-- expirada = o arquivo passou de 30 dias e foi apagado (a mensagem fica como "Foto expirada" / "Áudio expirado").
alter table public.chama_mensagens add column if not exists expirada boolean not null default false;

alter table public.chama_mensagens drop constraint if exists chama_mensagens_tipo_check;
alter table public.chama_mensagens add constraint chama_mensagens_tipo_check check (tipo in ('texto', 'foto', 'audio'));
alter table public.chama_mensagens drop constraint if exists chama_mensagens_midia_check;
alter table public.chama_mensagens add constraint chama_mensagens_midia_check check (
  (midia_bytes is null or midia_bytes between 1 and 614400) and (duracao_s is null or duracao_s between 0 and 60)
);

-- Texto: 1 a 4000 caracteres; vazio só quando a mensagem é foto/áudio (sem legenda).
alter table public.chama_mensagens drop constraint if exists chama_mensagens_texto_check;
alter table public.chama_mensagens drop constraint if exists chama_mensagens_texto_tipo_check;
alter table public.chama_mensagens add constraint chama_mensagens_texto_tipo_check check (
  (tipo = 'texto' and char_length(texto) between 1 and 4000) or (tipo <> 'texto' and char_length(texto) <= 4000)
);

-- Limpeza dos 30 dias: acha rápido as mídias ainda guardadas e velhas.
create index if not exists chama_mensagens_midia_idx on public.chama_mensagens (criado) where midia_path is not null;

select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'chama-chat';
