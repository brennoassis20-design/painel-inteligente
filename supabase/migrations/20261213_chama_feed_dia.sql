-- Feed do Chama Acesa: novo tipo de evento "dia" (a pessoa cumpriu o dia; chave dia:AAAA-MM-DD, 1 por pessoa por dia).
-- Idempotente. Rodar ANTES de publicar o código que grava o tipo (senão o insert do evento é recusado, sem derrubar o app).
alter table public.chama_feed drop constraint if exists chama_feed_tipo_check;
alter table public.chama_feed add constraint chama_feed_tipo_check
  check (tipo in ('meta', 'restaurada', 'plano', 'liga', 'versos', 'dia'));
