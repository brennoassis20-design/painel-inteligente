-- Chama Acesa: excluir conversa do Bate-papo só para quem excluiu. Idempotente e aditivo: rode ANTES de publicar o código novo.
-- `limpa_ate` = a pessoa excluiu a conversa até este instante: mensagens até aqui não aparecem mais para ela; as novas aparecem.
-- Nenhuma mensagem é apagada: a outra pessoa continua com a conversa inteira.
alter table public.chama_chat_lidas add column if not exists limpa_ate timestamptz;
