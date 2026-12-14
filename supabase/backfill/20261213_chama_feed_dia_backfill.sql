-- NÃO RODAR sozinho: rode DEPOIS da migração 20261213_chama_feed_dia.sql.
-- Cria 1 evento "dia" para cada perfil (área 6) que cumpriu o dia hoje ou ontem (horário de São Paulo), para o feed nascer com conteúdo.
-- Idempotente: a chave dia:<data> é única por pessoa; rodar de novo não duplica. A visibilidade (ranking escondido, bloqueios) é aplicada na leitura.
insert into public.chama_feed (user_id, tipo, dados, chave, criado)
select p.user_id,
       'dia',
       jsonb_build_object('chama', p.chama_atual, 'dia', p.dias_feitos),
       'dia:' || p.ultima_data::text,
       least(now(), (p.ultima_data::timestamp + interval '12 hours') at time zone 'America/Sao_Paulo')
from public.chama_perfil p
where p.area_id = 6
  and p.chama_atual > 0
  and p.ultima_data >= ((now() at time zone 'America/Sao_Paulo')::date - 1)
  and p.ultima_data <= (now() at time zone 'America/Sao_Paulo')::date
on conflict (user_id, chave) do nothing;
