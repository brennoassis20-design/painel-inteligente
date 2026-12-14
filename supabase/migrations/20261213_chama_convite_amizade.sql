-- NÃO APLICADO. Chama Acesa: convite aceito = amizade nos dois sentidos.
-- O código novo já grava o follow mútuo em chama_seguindo quando alguém se cadastra pelo link de convite (?ref=).
-- Nenhuma coluna ou tabela nova é necessária (o aviso "aceitou seu convite" e os baús surpresa usam chama_perfil.extras, que já existe).
-- Este script é OPCIONAL: faz o mesmo para quem foi convidado ANTES desta versão (chama_perfil.convidado_por já preenchido),
-- para que "Fulano aceitou seu convite. Agora vocês são amigos." seja verdade também para eles. Idempotente.
-- Pré-requisito: 20261212_chama_amigos.sql aplicado (tabela chama_seguindo).

insert into public.chama_seguindo (seguidor, seguido)
select p.convidado_por, p.user_id from public.chama_perfil p
where p.convidado_por is not null and p.convidado_por <> p.user_id
on conflict (seguidor, seguido) do nothing;

insert into public.chama_seguindo (seguidor, seguido)
select p.user_id, p.convidado_por from public.chama_perfil p
where p.convidado_por is not null and p.convidado_por <> p.user_id
on conflict (seguidor, seguido) do nothing;
